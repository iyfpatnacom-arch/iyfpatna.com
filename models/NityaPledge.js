import mongoose from "mongoose";
import { PLEDGE_STATUSES } from "@/lib/donations/nitya";

/**
 * One monthly standing order for nitya seva — the mandate, not the money.
 *
 * This is the row that would be a `Donation` if a donation were a thing that
 * happened once. It is not: a pledge is an *authorisation*, and the money it
 * produces arrives a month at a time for as long as the donor leaves it
 * running. So the two are kept apart, and kept apart in a very specific way —
 *
 *   this collection       the mandate: who pledged, how much a month, is it
 *                         still running, when is it next due
 *   `Donation`            each charge it produced, one row per month, each
 *                         with its own order ID, its own 80G receipt and its
 *                         own line in the temple's totals
 *
 * That split is the single most important decision in this feature and it is
 * worth being plain about why. The alternative — keeping the twelve charges
 * as an array on the pledge — would have been less code and would have
 * quietly broken every existing thing that counts money on this site. The
 * admin donation totals, the per-seva year-end report, `/api/receipt`, the
 * donor's own receipt email and Form 10BE all read `Donation`. A rupee that
 * arrived through a mandate is a rupee the trust received, the assessing
 * officer makes no distinction, and neither should the schema. So each charge
 * becomes an ordinary donation carrying a `recurring` back-reference, and
 * everything downstream kept working without being told this feature exists.
 *
 * What stays here is only what a donation row has no way to express: the
 * Razorpay subscription behind it, the plan that prices it, and the mandate's
 * own lifecycle — which is a different state machine from a payment's (see
 * `PLEDGE_STATUSES`) and must not be forced into `payment-schema.js`'s four
 * statuses. A payment is pending then settled, once, forever. A mandate goes
 * active, halts when a bank refuses it, and can be revived or cancelled.
 */

const NityaPledgeSchema = new mongoose.Schema(
  {
    /** NS-101 — short enough to read down the helpline, like every other. */
    orderId: { type: String, required: true, unique: true },

    /** Rupees a month, as the bank will be asked for it. */
    amount: { type: Number, required: true },
    /** Thirty of these make `amount`; stored so a reprint cannot re-divide. */
    perDay: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    /** The published tier this matched on the day, or null for a custom sum. */
    tierKey: { type: String, default: null },

    /* Set when the donor happened to be signed in. Never a precondition —
       most people who give have no account and must not need one — but worth
       far more here than on a one-time gift: an account is how somebody finds
       the pledge they set up two years ago in order to stop it. The pledge
       page also works from its signed link alone, for everyone else. */
    clerkId: { type: String, index: true },

    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    /** Ten digits, no +91 — normalised before it is stored. */
    phone: { type: String, required: true, trim: true },

    /* The same single free-text block a donation carries, and for the same
       reason: an 80G receipt needs an address a postal worker can read. It
       matters more here, because this address is snapshotted onto *every*
       monthly receipt this pledge goes on to produce — see the webhook. The
       PIN is read back out of it by `extractPincode`. */
    address: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },

    /* Optional, as on a donation. Worth asking for once here rather than
       twelve times a year: a donor who gives their PAN to the mandate has
       given it to every receipt the mandate will ever produce. */
    pan: { type: String, default: null, trim: true, uppercase: true },

    locale: { type: String, enum: ["hi", "en"], default: "hi" },

    /**
     * The mandate as Razorpay holds it.
     *
     * `subscriptionId` is the authority on everything in here. Every field
     * beside it is a copy of what Razorpay last told us, kept so the pledge
     * page can be drawn without calling the API on every render — and
     * re-read from the API whenever a decision depends on it (cancelling,
     * reconciling a charge), because a webhook can be late or lost and a
     * cached status must never be what a donor's money rides on.
     */
    subscription: {
      status: { type: String, enum: PLEDGE_STATUSES, default: "pending" },
      subscriptionId: { type: String, default: null, index: true },
      planId: { type: String, default: null },
      /* Paise, as Razorpay priced the plan. Compared against `amount` when a
         charge lands, exactly as `result.js` compares a one-time payment:
         never trust the figure that comes back, check it against the one
         recorded before the donor left for the gateway. */
      planAmount: { type: Number, default: null },
      /** How many months the mandate was authorised for. */
      totalMonths: { type: Number, default: null },
      /** Razorpay's own count of charges it has collected. */
      paidCount: { type: Number, default: 0 },
      /** When the bank is next due to be asked. Razorpay's `charge_at`. */
      nextChargeAt: { type: Date, default: null },
      activatedAt: { type: Date, default: null },
      cancelledAt: { type: Date, default: null },
      /* Who stopped it: "donor" from the pledge page, "temple" from admin,
         "razorpay" when it halted or ran to completion on its own. */
      cancelledBy: { type: String, default: null },
      /** Why the bank last refused, for the donor to act on. */
      failureMessage: { type: String, default: null },
      /** Razorpay's hosted authorisation page, for the "finish setup" link. */
      shortUrl: { type: String, default: null },
      /** What Razorpay last said, verbatim, for reconciliation by hand. */
      raw: { type: mongoose.Schema.Types.Mixed, default: null },
    },

    /**
     * Money actually collected, counted here as well as in `Donation`.
     *
     * A denormalised total, and a deliberate one. The pledge page and the
     * admin list both want "₹3,960 given over 12 months" and neither should
     * aggregate the donation collection to draw one row. `Donation` stays the
     * authority — this is a running tally kept beside the mandate, written in
     * the same update that creates each charge's donation row.
     */
    collected: {
      count: { type: Number, default: 0 },
      amount: { type: Number, default: 0 },
      lastChargeAt: { type: Date, default: null },
      /** The `DN` order ID of the most recent charge, for the "latest receipt" link. */
      lastDonationOrderId: { type: String, default: null },

      /**
       * Every Razorpay payment ID this pledge has already been credited for.
       *
       * The idempotency gate, and the reason it lives here rather than being
       * a unique index on the donation: Razorpay delivers `subscription.charged`
       * more than once as a matter of course — it retries anything that is not
       * a 2xx — and twice-recorded money is worse than unrecorded money,
       * because it is money the temple would report to the Income Tax
       * Department twice under the same donor's PAN.
       *
       * `$addToSet` on this array is what makes recording a charge atomic:
       * only the writer that actually adds the ID goes on to create the
       * donation row, so concurrent deliveries cannot both win. An index on
       * `Donation.payment.trackingId` would have been the obvious alternative
       * and is the wrong one — it would mean adding a unique constraint to a
       * live collection whose existing rows mostly hold null there.
       */
      chargeIds: { type: [String], default: [] },
    },

    notifications: {
      /**
       * When the welcome email was claimed — the lock, not the record.
       *
       * These two fields look redundant and are not, which is worth stating
       * because collapsing them into one is a bug this schema already had.
       * `welcomeSent` is the honest answer to "did a mail actually go", and it
       * is therefore false when Resend is unconfigured or refused. If that
       * same field were also the lock, every one of those outcomes would
       * unlock it, and Razorpay's next webhook delivery would send the mail
       * again — for ten years, on every charge.
       *
       * So the claim is a timestamp that is only ever set, and the outcome is
       * recorded separately beside it. A send that genuinely failed is visible
       * in `attempts` for somebody to act on rather than retried forever.
       */
      welcomeClaimedAt: { type: Date, default: null },
      /** Whether the welcome email was actually delivered. */
      welcomeSent: { type: Boolean, default: false },
      attempts: { type: [mongoose.Schema.Types.Mixed], default: [] },
    },

    /**
     * A ₹1 pledge raised from the test card, not a gift.
     *
     * On the row rather than inferred from `amount === 1`, because the flag
     * that allows ₹1 can be turned off again and the row has to stay
     * self-describing afterwards — a month later, reading the ledger, "was
     * this a test?" must be answerable from the document and not from what a
     * feature flag happened to say the day it was created.
     *
     * Every `Donation` the mandate goes on to produce carries the same mark
     * (`recurring.test`), which is how the temple's totals can be cleaned of
     * them. See `lib/donations/nitya.js` for why the rung exists at all.
     */
    test: { type: Boolean, default: false },

    /* The browser's, not the donor's — see the same block on `Donation`. */
    meta: {
      userAgent: { type: String },
      fbp: { type: String },
      fbc: { type: String },
    },
  },
  { timestamps: true },
);

/* "What has this person pledged?" — asked from the helpline, where the caller
   has a phone number and nothing else. */
NityaPledgeSchema.index({ phone: 1, createdAt: -1 });
/* The admin list, and the only question it opens with: who is still giving. */
NityaPledgeSchema.index({ "subscription.status": 1, createdAt: -1 });

export default mongoose.models.NityaPledge ||
  mongoose.model("NityaPledge", NityaPledgeSchema);
