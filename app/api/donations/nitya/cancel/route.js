import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db/connect";
import { getOptionalAuth } from "@/lib/auth-config";
import NityaPledge from "@/models/NityaPledge";
import { isCancellable } from "@/lib/donations/nitya";
import { gatewayConfig } from "@/lib/payments/gateways";
import { cancelSubscription, fetchSubscription } from "@/lib/payments/subscriptions";
import { applySubscription } from "@/lib/donations/nitya-settle";
import { verifyOrderToken } from "@/lib/payments/order-link";
import { check, clientKey } from "@/lib/rate-limit";

/**
 * Stopping a monthly pledge.
 *
 * This route is the promise the rest of the feature is sold on. The landing
 * page says "stop any time", the form says it above the submit button and the
 * confirmation email says it again with a link — all of which is worth nothing
 * if the button at the end of that link is slow, conditional, or asks the
 * donor to email somebody. So: one POST, no reason required, no retention
 * flow, and it takes effect immediately rather than at the end of the cycle.
 *
 * Authorisation is the signed pledge token, or a signed-in donor who owns the
 * pledge — the same pair the pledge page itself accepts, because the link in a
 * two-year-old email is realistically how somebody arrives here and most
 * people who pledge never made an account.
 *
 * Razorpay is the thing that actually has to stop. The pledge row is updated
 * from Razorpay's answer and never ahead of it: a row marked cancelled while
 * the mandate still stands would be the worst possible failure here — a donor
 * shown "stopped" who keeps being charged.
 */

function fail(status, error, headers) {
  return NextResponse.json({ ok: false, error }, { status, headers });
}

export async function POST(request) {
  const limit = check(clientKey(request, "nitya-cancel"), {
    limit: 10,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.allowed) {
    return fail(429, "rate_limited", { "Retry-After": String(limit.retryAfterSeconds) });
  }

  const body = await request.json().catch(() => null);
  const orderId = String(body?.orderId || "").trim();
  if (!orderId) return fail(404, "not_found");

  await dbConnect();
  const pledge = await NityaPledge.findOne({ orderId }).lean();
  if (!pledge) return fail(404, "not_found");

  let allowed = await verifyOrderToken(orderId, body?.token);
  if (!allowed && pledge.clerkId) {
    const { userId } = await getOptionalAuth();
    allowed = Boolean(userId) && userId === pledge.clerkId;
  }
  /* 404 rather than 403, as the pledge page does: whether NS-214 exists is
     not something an unauthenticated caller gets to learn. */
  if (!allowed) return fail(404, "not_found");

  const status = pledge.subscription?.status || "pending";

  /* Already stopped. Answered as a success rather than an error, because from
     the donor's side it is one — they wanted it off and it is off — and
     because a double tap on a phone must not produce a red banner saying
     something went wrong when nothing did. */
  if (!isCancellable(status)) {
    return NextResponse.json({ ok: true, status, alreadyStopped: true });
  }

  const subscriptionId = pledge.subscription?.subscriptionId;
  if (!subscriptionId) {
    /* A pledge whose mandate was never registered — the donor abandoned the
       authorisation. There is nothing at Razorpay to cancel and nothing that
       can ever charge them, so it is closed locally and honestly. */
    await NityaPledge.updateOne(
      { orderId },
      {
        $set: {
          "subscription.status": "cancelled",
          "subscription.cancelledAt": new Date(),
          "subscription.cancelledBy": body?.by === "temple" ? "temple" : "donor",
        },
      },
    );
    return NextResponse.json({ ok: true, status: "cancelled" });
  }

  const config = gatewayConfig("razorpay");
  if (!config) return fail(503, "payment_unavailable");

  try {
    const cancelled = await cancelSubscription(config, subscriptionId);
    const updated = await applySubscription(orderId, cancelled, {
      cancelledBy: body?.by === "temple" ? "temple" : "donor",
    });
    return NextResponse.json({
      ok: true,
      status: updated?.subscription?.status || "cancelled",
    });
  } catch (error) {
    /*
     * Razorpay refuses to cancel what it has already cancelled, and that is
     * the commonest failure to land here: the donor pressed the button in two
     * tabs, or the bank halted the mandate out from under them between the
     * page rendering and the tap.
     *
     * So before reporting a failure, ask what state the mandate is actually
     * in. If it is already stopped, the donor has got what they came for and
     * should be told so — an error here would send somebody to the helpline
     * about a standing order that is not running.
     */
    console.error(`[nitya] could not cancel ${subscriptionId}`, error);
    try {
      const actual = await fetchSubscription(config, subscriptionId);
      const updated = await applySubscription(orderId, actual);
      const now = updated?.subscription?.status;
      if (now && !isCancellable(now)) {
        return NextResponse.json({ ok: true, status: now, alreadyStopped: true });
      }
    } catch (reread) {
      console.error(`[nitya] could not re-read ${subscriptionId}`, reread);
    }
    return fail(502, "cancel_failed");
  }
}
