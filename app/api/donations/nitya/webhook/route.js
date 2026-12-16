import { NextResponse } from "next/server";
import { getRazorpayConfig, verifyWebhookSignature } from "@/lib/payments/razorpay";
import { fetchSubscription } from "@/lib/payments/subscriptions";
import { applySubscription, recordCharge } from "@/lib/donations/nitya-settle";
import { loggerProvider, paymentWebhookLogger } from "@/instrumentation";

export const dynamic = "force-dynamic";

/**
 * Razorpay webhook for monthly mandates.
 *
 * This endpoint is not a backstop the way `/api/payment/webhook` is — it is
 * the *only* way the temple ever learns that a monthly charge happened. A
 * one-time donor comes back from the gateway and their own browser reports the
 * result; the eleventh month of a standing order is collected at two in the
 * morning with nobody's browser open anywhere. Every rupee after the first
 * arrives through here and nowhere else.
 *
 * It is a second endpoint rather than a branch in the existing one for two
 * reasons. The events are disjoint — a subscription payment carries no order,
 * so `settlePayment` returns null for it and the old route could never settle
 * one anyway — and the money path that already works for courses, donations,
 * books and the festival should not be edited to add a feature beside it.
 *
 * Register, in the Razorpay Dashboard → Settings → Webhooks, a second webhook:
 *
 *   URL     https://iyfpatna.in/api/donations/nitya/webhook
 *   Secret  RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET (or the same secret as the
 *           other webhook, which this falls back to)
 *   Events  subscription.activated, subscription.charged,
 *           subscription.pending, subscription.halted,
 *           subscription.cancelled, subscription.completed
 *
 * Razorpay retries anything that is not a 2xx, and everything below is safe to
 * run twice (see `nitya-settle.js`), so a failure answers 500 and lets the
 * retry try again.
 */

/**
 * The mandate's own lifecycle. All of these mean the same thing to us —
 * re-read the subscription from Razorpay and write down what it says — so they
 * are handled as one rather than as six branches that could disagree.
 *
 *   activated  the bank approved the mandate; the pledge goes live
 *   pending    a charge failed and Razorpay is retrying it
 *   halted     the retries ran out; the donor has to re-authorise
 *   cancelled  stopped, by the donor, the temple, or the bank
 *   completed  it ran its full ten years
 */
const LIFECYCLE = new Set([
  "subscription.activated",
  "subscription.pending",
  "subscription.halted",
  "subscription.cancelled",
  "subscription.completed",
]);

/** Money. The event that actually pays for bhoga. */
const CHARGED = "subscription.charged";

/**
 * Which secret signs this endpoint.
 *
 * Its own by preference, because a second webhook in the Razorpay dashboard
 * gets its own secret and rotating one should not silently stop the other. It
 * falls back to the main webhook's secret for the common setup where both URLs
 * were registered with the same one.
 */
function webhookSecret(config) {
  return (
    (process.env.RAZORPAY_SUBSCRIPTION_WEBHOOK_SECRET || "").trim() ||
    config?.webhookSecret ||
    null
  );
}

export async function POST(request) {
  const config = getRazorpayConfig();
  const secret = webhookSecret(config);
  if (!config || !secret) {
    return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });
  }

  const raw = await request.text();
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature"), secret)) {
    console.error("[nitya] webhook with a bad signature");
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const name = String(event?.event || "");
  const delivered = event?.payload?.subscription?.entity;
  const subscriptionId = delivered?.id;

  if ((name !== CHARGED && !LIFECYCLE.has(name)) || !subscriptionId) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    /*
     * Re-read rather than trust the delivered entity — but never *depend* on
     * being able to.
     *
     * The payload is signature-verified, so the re-read is not about
     * authenticity. It is about staleness: Razorpay's queue can deliver an
     * event minutes late and out of order with its siblings, and a
     * `paid_count` or a `charge_at` from the wrong moment, written onto a
     * pledge, is a page telling a donor their next collection is a date that
     * has passed. The API answers with the mandate as it is now, so it is
     * asked first.
     *
     * When it cannot be reached, the delivered entity is used instead. That
     * fallback matters more than it looks: answering 500 and leaning on
     * Razorpay's retries sounds safe, and is not, because those retries are
     * finite. An API that is slow for longer than they last would mean a
     * donation that really was collected from a donor's bank account and is
     * recorded nowhere — the worst outcome this file can produce, and strictly
     * worse than acting on a signed payload that might be a few minutes stale.
     *
     * Staleness is already handled downstream: `applySubscription` refuses to
     * un-cancel a stopped pledge from a late event, and `recordCharge` is
     * keyed on the payment ID, so a fresher read arriving afterwards corrects
     * the status without double-counting a rupee.
     */
    let subscription;
    try {
      subscription = await fetchSubscription(config, subscriptionId);
    } catch (error) {
      console.error(
        `[nitya] could not re-read ${subscriptionId}; acting on the signed payload`,
        error,
      );
      subscription = delivered;
    }

    const orderId = String(
      subscription?.notes?.orderId || delivered?.notes?.orderId || "",
    ).trim();

    // A mandate from another integration on the same Razorpay account.
    if (!orderId) return NextResponse.json({ ok: true, ignored: true });

    const pledge = await applySubscription(orderId, subscription);
    if (!pledge) return NextResponse.json({ ok: true, ignored: true });

    /* The charge itself, recorded as an ordinary donation with its own 80G
       receipt — see `recordCharge`. Returns null when this delivery is a
       repeat of one already credited, which is the usual case for a retry. */
    let donationOrderId = null;
    if (name === CHARGED) {
      donationOrderId = await recordCharge(
        orderId,
        event?.payload?.payment?.entity,
        subscription,
      );
    }

    paymentWebhookLogger?.emit({
      severityText: "INFO",
      body: "nitya webhook processed",
      attributes: {
        source: "razorpay_subscription_webhook",
        gateway_event: name,
        payment_kind: "nitya",
        pledge_status: pledge.subscription?.status || "unknown",
        charge_recorded: Boolean(donationOrderId),
      },
    });
    await loggerProvider?.forceFlush().catch(() => {});

    return NextResponse.json({ ok: true });
  } catch (error) {
    paymentWebhookLogger?.emit({
      severityText: "ERROR",
      body: "nitya webhook settlement failed",
      attributes: {
        source: "razorpay_subscription_webhook",
        gateway_event: name,
        error_category: "subscription_settlement_failed",
      },
    });
    await loggerProvider?.forceFlush().catch(() => {});
    console.error(`[nitya] webhook for ${subscriptionId} failed`, error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
