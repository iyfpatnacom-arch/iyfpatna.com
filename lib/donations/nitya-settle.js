import { dbConnect } from "@/lib/db/connect";
import NityaPledge from "@/models/NityaPledge";
import Donation from "@/models/Donation";
import { DONATION_ORDER_PREFIX, sevaTitles } from "@/lib/donations/catalog";
import { getSeva } from "@/lib/donations/sevas";
import { NITYA_SEVA } from "@/lib/site-config";
import { generateOrderId } from "@/lib/payments/order-id";
import { subscriptionUpdate } from "@/lib/payments/subscriptions";
import { sendDonationConfirmation } from "@/lib/donations/notify";
import { sendPledgeWelcome } from "@/lib/donations/nitya-notify";
import { reportDonationPurchase } from "@/lib/analytics/meta-capi";

/**
 * Writing what Razorpay says about a mandate onto the pledge it belongs to.
 *
 * The twin of `lib/payments/result.js`, for the recurring pipeline — and like
 * that file, everything in here is written to be safe to run twice. Razorpay
 * retries any webhook that is not a 2xx, the donor's own browser arrives at
 * the callback carrying the same news, and a donor refreshing their pledge
 * page can ask for the mandate to be re-read. All three paths land here, and
 * none of them may double-count a rupee or send a second receipt.
 */

/** The donor's browser is mid-redirect on the callback path. */
const NOTIFY_BUDGET_MS = 10000;

function withBudget(promise, ms = NOTIFY_BUDGET_MS) {
  return Promise.race([
    promise.catch(() => null),
    new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), ms);
      timer.unref?.();
    }),
  ]);
}

/** Records a delivery outcome without ever failing the write it followed. */
async function recordNotification(orderId, kind, outcome) {
  if (!outcome) return;
  await NityaPledge.updateOne(
    { orderId },
    {
      ...(kind === "welcome"
        ? { $set: { "notifications.welcomeSent": Boolean(outcome.ok && !outcome.logged) } }
        : {}),
      $push: {
        "notifications.attempts": {
          kind,
          ok: Boolean(outcome.ok),
          error: outcome.error || null,
          at: new Date(),
        },
      },
    },
  ).catch((error) => console.error("[nitya] notification record failed", error));
}

/**
 * Applies a subscription's current state to its pledge.
 *
 * `subscription` must be an entity read from Razorpay's API or delivered in a
 * signature-verified webhook — never anything the browser carried back. The
 * browser is told which mandate it authorised and nothing is taken from it but
 * the ID, which is then looked up.
 *
 * The welcome email is sent by whichever path first sees the mandate go
 * active, exactly once, under the same conditional-update trick
 * `recordPaymentOutcome` uses: only the writer that moves
 * `notifications.welcomeSent` from false wins, so the callback and the webhook
 * racing each other produce one email rather than two.
 *
 * Returns the pledge as it now stands, or null when no such pledge is ours.
 */
export async function applySubscription(orderId, subscription, { cancelledBy } = {}) {
  await dbConnect();

  const existing = await NityaPledge.findOne({ orderId: String(orderId || "") }).lean();
  if (!existing) return null;

  const update = subscriptionUpdate(subscription, { cancelledBy });

  /*
   * A cancelled mandate is final, as a captured payment is.
   *
   * Razorpay can deliver an older event after a newer one — a `charged` for
   * last month arriving after this month's `cancelled` — and a pledge that
   * flickered back to "active" after the donor stopped it would be the site
   * telling them their standing order is still running when it is not. Only
   * the money-bearing fields are taken from a late event; the status is not.
   */
  if (existing.subscription?.status === "cancelled" && update["subscription.status"] !== "cancelled") {
    delete update["subscription.status"];
    delete update["subscription.activatedAt"];
  }

  const updated = await NityaPledge.findOneAndUpdate(
    { orderId: existing.orderId },
    { $set: update },
    { returnDocument: "after" },
  ).lean();

  if (updated?.subscription?.status === "active" && !updated.notifications?.welcomeClaimedAt) {
    /*
     * Claim the email before sending it, so a concurrent delivery finds it
     * claimed and only one mail goes out.
     *
     * The claim is `welcomeClaimedAt` and *not* `welcomeSent`, which is the
     * distinction this whole block turns on. `welcomeSent` records whether a
     * mail was really delivered, so it is false whenever Resend is
     * unconfigured or refuses — and if that field were the lock, each of those
     * outcomes would release it and the next webhook delivery would send
     * again. The timestamp is only ever set, so the claim holds regardless of
     * how the send turns out, and the outcome is recorded beside it.
     */
    const claimed = await NityaPledge.findOneAndUpdate(
      { orderId: existing.orderId, "notifications.welcomeClaimedAt": null },
      { $set: { "notifications.welcomeClaimedAt": new Date() } },
      { returnDocument: "after" },
    ).lean();

    if (claimed) {
      const outcome = await withBudget(sendPledgeWelcome(claimed));
      await recordNotification(existing.orderId, "welcome", outcome);
      /* The post-claim document, so a caller is not handed a pledge that
         still says the welcome is unclaimed. `welcomeSent` is written after
         this by `recordNotification` and is deliberately not re-read — the
         pledge page reloads from the database anyway, and the callback route
         only wants the locale. */
      return claimed;
    }
  }

  return updated;
}

/**
 * Records one monthly charge: an ordinary donation, plus the pledge's tally.
 *
 * This is the function that makes the whole design work. A nitya seva charge
 * becomes a `Donation` row indistinguishable from a one-time gift except for
 * its `recurring` block — same seva key, same snapshotted seva title, same
 * donor name and address and PAN, same `payment.status: "success"`. So the
 * admin totals count it, `/api/receipt` draws its 80G acknowledgement,
 * `sendDonationConfirmation` emails it, and the year-end per-seva report
 * includes it, none of which had to be taught about mandates.
 *
 * The donor's details are copied from the pledge as it stands *now*, not from
 * the first month: somebody who moved house and asked the temple to update
 * their address should have the new one on next month's receipt.
 *
 * Idempotency is the pledge's `collected.chargeIds` set (see the model). The
 * `$addToSet` below is the gate: a second delivery of the same
 * `subscription.charged` modifies nothing, learns that, and stops.
 *
 * Returns the donation's order ID, or null when the charge was already
 * recorded or the payment is not one to credit.
 */
export async function recordCharge(orderId, payment, subscription) {
  const paymentId = String(payment?.id || "");
  if (!paymentId) return null;

  /* Only money actually taken. A subscription payment that failed is reported
     on the pledge by its status, not written in as a donation. */
  if (String(payment?.status) !== "captured") return null;

  await dbConnect();

  const pledge = await NityaPledge.findOne({ orderId: String(orderId || "") }).lean();
  if (!pledge) return null;

  // ── the gate ──────────────────────────────────────────────────────────
  const gate = await NityaPledge.updateOne(
    { orderId: pledge.orderId, "collected.chargeIds": { $ne: paymentId } },
    { $addToSet: { "collected.chargeIds": paymentId } },
  );
  if (!gate.modifiedCount) return null;

  const amount = Number(payment.amount) / 100;

  /*
   * What the charge was for, against what the mandate said it would be.
   *
   * The same check `result.js` makes on every one-time payment — never trust
   * the amount that comes back — and it carries further here, because a
   * mismatch on a mandate is not one wrong charge, it is a wrong charge every
   * month. It is recorded rather than rejected: the money has already left
   * the donor's account and the temple has it, so the row must exist and say
   * so. `amountMismatch` is the flag an admin reconciles from.
   */
  const mismatch =
    Math.abs(amount - Number(pledge.amount)) > 0.009 ||
    String(payment.currency || "INR") !== String(pledge.currency || "INR");

  if (mismatch) {
    console.error(
      `[nitya] amount mismatch on ${pledge.orderId}: pledged ${pledge.amount} ${pledge.currency}, charged ${amount} ${payment.currency}`,
    );
  }

  const seva = getSeva(NITYA_SEVA.slug);
  const cycle = Number(subscription?.paid_count) || (pledge.collected?.count || 0) + 1;

  let donation;
  try {
    const sevaTitle = await sevaTitles(seva);
    const donationOrderId = await generateOrderId(DONATION_ORDER_PREFIX);

    donation = await Donation.create({
      orderId: donationOrderId,
      sevaKey: seva.key,
      sevaSlug: seva.slug,
      sevaTitle,
      amount,
      currency: payment.currency || "INR",
      name: pledge.name,
      email: pledge.email,
      phone: pledge.phone,
      address: pledge.address,
      pincode: pledge.pincode,
      ...(pledge.pan ? { pan: pledge.pan } : {}),
      ...(pledge.clerkId ? { clerkId: pledge.clerkId } : {}),
      locale: pledge.locale,
      payment: {
        status: "success",
        provider: "razorpay",
        trackingId: paymentId,
        bankRefNo:
          payment.acquirer_data?.rrn ||
          payment.acquirer_data?.upi_transaction_id ||
          null,
        paymentMode: payment.method === "upi" ? "UPI AutoPay" : payment.method || null,
        paidAt: payment.created_at ? new Date(payment.created_at * 1000) : new Date(),
        amountMismatch: mismatch,
        raw: {
          payment: {
            id: payment.id,
            status: payment.status,
            method: payment.method,
            amount: payment.amount,
            currency: payment.currency,
            vpa: payment.vpa || null,
            acquirer_data: payment.acquirer_data || {},
            created_at: payment.created_at,
          },
          subscription: { id: subscription?.id, paid_count: subscription?.paid_count },
        },
      },
      recurring: {
        pledgeOrderId: pledge.orderId,
        subscriptionId: subscription?.id || pledge.subscription?.subscriptionId || null,
        cycle,
        /* Carried down from the pledge, so a ₹1 test charge is recognisable
           where the money is counted rather than only on the mandate that
           produced it. Nothing downstream treats it differently — the receipt
           is real because the collection was — it is only how a test run is
           found again and cleared out. */
        ...(pledge.test ? { test: true } : {}),
      },
      /* The pledge's own Meta cookies, carried onto every charge it makes.
         The ad click that produced a standing order produced all twelve of
         its months, and `fbc` is the only thing that can say so — the browser
         that held it was gone eleven months ago. */
      meta: {
        ...(pledge.meta?.fbp ? { fbp: pledge.meta.fbp } : {}),
        ...(pledge.meta?.fbc ? { fbc: pledge.meta.fbc } : {}),
      },
    });
  } catch (error) {
    /* The gate is held but no donation exists, which would strand the charge
       for good. Let it go so Razorpay's next retry can record it properly. */
    await NityaPledge.updateOne(
      { orderId: pledge.orderId },
      { $pull: { "collected.chargeIds": paymentId } },
    ).catch(() => {});
    throw error;
  }

  await NityaPledge.updateOne(
    { orderId: pledge.orderId },
    {
      $inc: { "collected.count": 1, "collected.amount": amount },
      $set: {
        "collected.lastChargeAt": donation.payment.paidAt,
        "collected.lastDonationOrderId": donation.orderId,
      },
    },
  );

  /* The 80G receipt for this month, and the conversion report — the same two
     things `payables.js` does when a one-time donation is confirmed, called
     directly because this charge never passed through that pipeline. The
     report's failure is kept to itself: a Meta outage must not cost the
     temple its record of having sent a receipt. */
  const [notified] = await Promise.all([
    withBudget(sendDonationConfirmation(donation.toObject())),
    reportDonationPurchase(donation.toObject()).catch((error) => {
      console.error("[meta] nitya charge report failed", error);
    }),
  ]);

  if (notified) {
    await Donation.updateOne(
      { orderId: donation.orderId },
      {
        $set: { "notifications.emailSent": Boolean(notified.ok && !notified.logged) },
        $push: {
          "notifications.attempts": {
            kind: "confirmation_email",
            ok: Boolean(notified.ok),
            error: notified.error || null,
            at: new Date(),
          },
        },
      },
    ).catch((error) => console.error("[nitya] receipt record failed", error));
  }

  await recordNotification(pledge.orderId, "charge_receipt", notified);

  return donation.orderId;
}
