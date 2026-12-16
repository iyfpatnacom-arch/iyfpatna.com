import { NextResponse } from "next/server";
import { ORG } from "@/lib/site-config";
import { getRazorpayConfig, verifySubscriptionSignature } from "@/lib/payments/razorpay";
import { fetchSubscription } from "@/lib/payments/subscriptions";
import { applySubscription } from "@/lib/donations/nitya-settle";
import { pledgeStatusPath } from "@/lib/payments/order-link";

export const dynamic = "force-dynamic";

/**
 * Where Razorpay returns a donor after they authorise the mandate.
 *
 * Its own callback rather than `/api/payment/response`, because what arrives
 * is a different shape: `razorpay_subscription_id` where a one-time payment
 * carries `razorpay_order_id`, signed in the opposite field order. A single
 * route that sniffed which it was holding would be a route that eventually
 * guessed wrong about somebody's money.
 *
 * The donor's browser arrives here as a cross-site POST. Nothing about this
 * request is authenticated by a cookie — it cannot be, they may be coming back
 * from a UPI app in a different browser session entirely. So the body is used
 * for one thing only: the subscription ID it names. Whether that mandate is
 * actually live is then re-read from Razorpay's API with the secret key, and
 * the pledge records what Razorpay said rather than what the browser carried.
 *
 * It is not where money is recorded. Authorisation is not payment (see
 * `lib/payments/subscriptions.js`): the first charge arrives by webhook,
 * minutes or a month later, and the pledge page is written to say "mandate
 * set up, first offering on the 14th" rather than claiming a donation.
 */

/** Where a donor goes when we cannot tell which pledge was theirs. */
function fallbackPath(lang) {
  return `/${lang === "en" ? "en" : "hi"}/donate/nitya-seva`;
}

async function back(request, lang, orderId) {
  /* The canonical origin, not the request's: Razorpay posts the donor back to
     whichever hostname it was configured with, and the signed pledge link has
     to work from there. */
  const base =
    String(ORG.siteUrl || "").trim().replace(/\/+$/, "") || request.nextUrl.origin;

  let path = fallbackPath(lang);
  if (orderId) {
    try {
      path = await pledgeStatusPath(orderId, lang);
    } catch (error) {
      console.error("[nitya] could not sign the pledge link", error);
    }
  }
  // 303 so the browser follows with GET instead of re-POSTing the payload.
  return NextResponse.redirect(new URL(path, base), 303);
}

export async function POST(request) {
  const lang = request.nextUrl.searchParams.get("lang") === "en" ? "en" : "hi";

  const config = getRazorpayConfig();
  if (!config) {
    console.error("[nitya] response received while Razorpay is unconfigured");
    return back(request, lang);
  }

  let form;
  try {
    form = await request.formData();
  } catch (error) {
    console.error("[nitya] unreadable response body", error);
    return back(request, lang);
  }

  const subscriptionId = String(form.get("razorpay_subscription_id") || "");
  const paymentId = String(form.get("razorpay_payment_id") || "");
  const signature = String(form.get("razorpay_signature") || "");

  if (!subscriptionId) {
    /* A failed authorisation posts back error fields and no subscription we
       can act on. The pledge stays `pending` and its page offers the mandate
       again — there is nothing to reconcile, because nothing was charged. */
    console.error("[nitya] response named no subscription");
    return back(request, lang);
  }

  if (paymentId && !verifySubscriptionSignature({ subscriptionId, paymentId, signature }, config)) {
    console.error(`[nitya] bad subscription signature for ${subscriptionId}`);
    return back(request, lang);
  }

  try {
    /* Razorpay's own account of the mandate, not the browser's. The order ID
       comes out of the notes set when it was created, which is the same trick
       the one-time pipeline uses and for the same reason — it is the only
       thing tying a gateway object back to a row of ours. */
    const subscription = await fetchSubscription(config, subscriptionId);
    const orderId = String(subscription?.notes?.orderId || "").trim();

    if (!orderId) {
      console.error(`[nitya] ${subscriptionId} is not a mandate we created`);
      return back(request, lang);
    }

    const pledge = await applySubscription(orderId, subscription);
    return back(request, pledge?.locale || lang, orderId);
  } catch (error) {
    /* The mandate may well be live, so the donor still goes to their pledge
       page; the webhook reconciles the row. */
    console.error("[nitya] failed to record the authorisation", error);
    return back(request, lang);
  }
}

/** A donor who lands here by hand (a bookmark, the back button). */
export async function GET(request) {
  const lang = request.nextUrl.searchParams.get("lang") === "en" ? "en" : "hi";
  return back(request, lang);
}
