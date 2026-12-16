import { NITYA_SEVA, ORG } from "@/lib/site-config";
import { razorpayApi, toPaise } from "./razorpay";

/**
 * Razorpay Subscriptions — the recurring half of this site's payments.
 *
 * Everything else here takes money once: an order is created for an exact
 * amount, the donor pays it, and the row is settled. A mandate is a different
 * animal and it is worth naming the differences rather than discovering them.
 *
 *   There is no order. A subscription is opened on Razorpay's checkout with a
 *   `subscription_id` where a one-time payment carries an `order_id`, so none
 *   of `payables.js` applies to it — `settlePayment` looks our order ID up in
 *   an order's notes, finds no order, and returns null. That is exactly right
 *   and it is why the existing webhook cannot settle these by accident: the
 *   two pipelines pass each other without touching.
 *
 *   The amount lives on a Plan, not on the payment. Razorpay prices a
 *   subscription by pointing it at a plan, and a plan is immutable — so a
 *   ₹330-a-month pledge and a ₹630-a-month pledge are two plans, reused by
 *   every donor who picks that figure (see `planForAmount`).
 *
 *   Authorisation is not payment. The donor's bank approves a *mandate* —
 *   UPI AutoPay, an e-mandate on a card or on net banking — and the first
 *   rupee may arrive minutes later or on the next cycle. So "the checkout
 *   succeeded" and "the temple has been paid" are two events here, where
 *   everywhere else on this site they are one, and the pledge page says
 *   "mandate set up" rather than "thank you for your donation" until a charge
 *   has actually landed.
 *
 * The money itself is never settled from this file. Each monthly charge is
 * recorded as an ordinary `Donation` by the webhook, which is what keeps the
 * temple's totals, the 80G receipts and Form 10BE correct without any of them
 * knowing mandates exist. See `app/api/donations/nitya/webhook`.
 */

/**
 * Where the mandate's authorisation returns to.
 *
 * Its own callback and not `/api/payment/response`, because the body that
 * arrives is a different shape — `razorpay_subscription_id` rather than
 * `razorpay_order_id`, signed in the opposite field order (see
 * `verifySubscriptionSignature`) — and because a route that had to sniff
 * which kind of success it was holding would be a route that one day guessed
 * wrong about somebody's money.
 */
export const NITYA_CALLBACK_PATH = "/api/donations/nitya/response";

// ── Plans ───────────────────────────────────────────────────────────────────

/**
 * The plan for one monthly amount, created on first use and reused after.
 *
 * Razorpay plans cannot be edited or deleted, which makes "create one per
 * donor" a quietly terrible idea: a year of pledges would leave a dashboard of
 * thousands of identical ₹330 plans and no way to tidy them. One plan per
 * distinct amount is the shape the API actually wants.
 *
 * Finding the existing one is a search rather than a stored map, and that is
 * the trade worth stating: it costs a listing call on the way to creating a
 * mandate, and it buys a lookup that cannot drift out of step with Razorpay.
 * A cached plan ID that had been created on a different account — a test key
 * swapped for a live one, most obviously — would point a live mandate at a
 * plan that does not exist there, which fails at the worst possible moment.
 * Asking Razorpay every time cannot be wrong about Razorpay.
 *
 * The notes are how one is recognised again: `nitya` and the rupee figure,
 * both ours, neither parsed out of a name a human might reword.
 */
const PLAN_NOTE_KIND = "nitya-seva";

/** How many plans to page through when looking for an existing one. */
const PLAN_PAGE = 100;

async function findPlan(config, amount) {
  const paise = toPaise(amount);

  /*
   * Fail-soft, and this is a judgement worth naming.
   *
   * This lookup sits on the critical path of every pledge: a donor is waiting
   * on it before they can even be shown their bank's mandate screen. It is
   * also the one call here that can be slow for reasons that have nothing to
   * do with them — it lists up to a hundred plans, and it shares the
   * ten-second budget meant for a single quick call. A timeout was observed
   * doing exactly that.
   *
   * Treating that as a failure would mean a donor who did everything right
   * being told "something went wrong" because a listing endpoint was busy.
   * Treating it as "no existing plan" means the worst case is a second plan
   * on the account for an amount that already had one — untidy in a dashboard
   * nobody reads, and invisible to the donor, who gets the right mandate for
   * the right rupees either way.
   *
   * An untidy dashboard is a far cheaper mistake than a lost standing order,
   * so it logs loudly and lets them through. Same call as
   * `alreadyPaidOnCcavenue` makes in /api/payment/initiate.
   */
  let items = [];
  try {
    /* Newest first is Razorpay's default and the right order here: the plans
       this site creates are few, and a freshly added amount is the one most
       likely to be looked up next. */
    ({ items = [] } = await razorpayApi(config, "GET", `/plans?count=${PLAN_PAGE}`));
  } catch (error) {
    console.error(
      `[nitya] could not list plans to reuse one for ₹${Number(amount)}; creating a new one`,
      error,
    );
    return null;
  }

  return (
    items.find(
      (plan) =>
        plan?.notes?.kind === PLAN_NOTE_KIND &&
        plan?.period === "monthly" &&
        plan?.interval === 1 &&
        Number(plan?.item?.amount) === paise &&
        String(plan?.item?.currency || "INR") === "INR",
    ) || null
  );
}

export async function planForAmount(amount, { config }) {
  const existing = await findPlan(config, amount);
  if (existing) return existing;

  return razorpayApi(config, "POST", "/plans", {
    period: "monthly",
    interval: 1,
    item: {
      /* The name a donor sees on their bank's mandate screen and on every
         Razorpay notification for the next ten years, so it says the temple
         and the seva rather than a plan code. */
      name: `Nitya Seva — ₹${Number(amount)}/month`.slice(0, 50),
      amount: toPaise(amount),
      currency: "INR",
      description: `Monthly nitya seva offering to ${ORG.parent}`.slice(0, 255),
    },
    notes: { kind: PLAN_NOTE_KIND, rupees: String(Number(amount)) },
  });
}

// ── Subscriptions ───────────────────────────────────────────────────────────

/**
 * The mandate for one pledge.
 *
 * `total_count` is required by Razorpay — a subscription cannot run forever —
 * so it is set to the ten years `NITYA_SEVA.totalMonths` allows for. That is a
 * horizon, not an obligation: the pledge can be cancelled from its own page on
 * any day, which the form says before it is submitted and the confirmation
 * email says again.
 *
 * `customer_notify: 0` is the one setting here that is a decision rather than
 * a requirement. Razorpay will happily email the donor about every charge in
 * its own words and its own branding; the temple sends an 80G receipt for each
 * one from this site instead (see the webhook), and two "we got your money"
 * emails a month from two senders is how a standing order starts to feel like
 * a subscription somebody meant to cancel.
 *
 * The notes carry our pledge ID and `kind`, for exactly the reason the
 * one-time orders' notes do: it is how a webhook arriving from Razorpay's
 * servers, with no session and no referrer, is traced back to the row it
 * belongs to.
 */
export function createSubscription(
  { orderId, planId, notify = false, notes },
  { lang = "hi", config } = {},
) {
  return razorpayApi(config, "POST", "/subscriptions", {
    plan_id: planId,
    total_count: NITYA_SEVA.totalMonths,
    quantity: 1,
    customer_notify: notify ? 1 : 0,
    notes: {
      orderId: String(orderId),
      kind: "nitya",
      lang: lang === "en" ? "en" : "hi",
      ...notes,
    },
  });
}

export function fetchSubscription(config, subscriptionId) {
  return razorpayApi(config, "GET", `/subscriptions/${encodeURIComponent(subscriptionId)}`);
}

/**
 * Stops a mandate.
 *
 * `cancel_at_cycle_end: 0` — immediately, not at the end of the month already
 * paid for. A donor who has decided to stop giving should not be charged once
 * more on the way out, and the month they have already given is not refunded
 * either way, so "immediately" is the only reading of the button that matches
 * what it says.
 */
export function cancelSubscription(config, subscriptionId) {
  return razorpayApi(
    config,
    "POST",
    `/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
    { cancel_at_cycle_end: 0 },
  );
}

/**
 * The options the browser hands to `new Razorpay(...)` to collect a mandate.
 *
 * `subscription_id` instead of `order_id` is the whole difference, and it
 * changes what the checkout shows: the donor is asked to approve a standing
 * instruction with their bank or UPI app rather than to pay a sum. The theme,
 * the prefill and the `redirect: true` round trip are the same as a one-time
 * payment's, for the same reason — a UPI app switch on a phone must not be
 * able to lose the result.
 */
export function buildSubscriptionCheckout(
  { orderId, description, prefill },
  subscription,
  { lang = "hi", config },
) {
  const locale = lang === "en" ? "en" : "hi";
  return {
    key: config.keyId,
    subscription_id: subscription.id,
    name: ORG.name,
    description: String(description || "").slice(0, 255),
    /* Razorpay shows this above the mandate consent. Spelling the recurrence
       out here as well as on our own form is not redundancy: this is the last
       screen before a bank-level authorisation, and it is the screen a donor
       will later say they did or did not understand. */
    recurring: 1,
    prefill: {
      name: prefill?.name || "",
      email: prefill?.email || "",
      contact: prefill?.phone ? `+91${prefill.phone}` : "",
    },
    notes: { orderId, kind: "nitya" },
    theme: { color: "#b4640c" },
    callback_url: `${config.siteUrl}${NITYA_CALLBACK_PATH}?lang=${locale}`,
  };
}

// ── Reading Razorpay's answer ───────────────────────────────────────────────

/**
 * Razorpay's subscription `status` → the five statuses this site stores.
 *
 * Razorpay's set is larger than a donor needs (see `PLEDGE_STATUSES`), and the
 * collapsing below is where that judgement is made rather than in a page.
 *
 * `authenticated` is the interesting one: the bank has approved the mandate
 * but the first charge has not been taken. It maps to `active` because from
 * the donor's side the thing they came to do is done — and the pledge page
 * reads `collected.count` to decide whether to say "first offering on the
 * 14th" or "₹330 received", so nothing claims money that has not arrived.
 *
 * `paused` maps to `halted` deliberately. Neither this site nor the donor can
 * pause a mandate, so a paused one is a mandate somebody stopped by hand in
 * the Razorpay dashboard, and the honest thing to show the donor is the same
 * "this needs attention" state a bank refusal produces.
 */
export function mapSubscriptionStatus(status) {
  switch (String(status || "").toLowerCase()) {
    case "authenticated":
    case "active":
      return "active";
    case "halted":
    case "paused":
      return "halted";
    case "cancelled":
    case "expired":
      return "cancelled";
    case "completed":
      return "completed";
    default:
      // created, pending — the mandate is not authorised yet.
      return "pending";
  }
}

/** Razorpay's seconds-since-epoch → a Date, or null. */
function at(seconds) {
  const value = Number(seconds);
  return Number.isFinite(value) && value > 0 ? new Date(value * 1000) : null;
}

/**
 * One subscription, as the `subscription.*` fields a pledge stores.
 *
 * Dotted paths rather than a whole object, exactly as `toPaymentUpdate` does
 * in `result.js`, so a write triggered by one webhook cannot blank a field
 * another one set. `planId` and `planAmount` in particular are written once at
 * creation and must survive every later update.
 */
export function subscriptionUpdate(subscription, { cancelledBy } = {}) {
  const status = mapSubscriptionStatus(subscription?.status);

  const update = {
    "subscription.status": status,
    "subscription.paidCount": Number(subscription?.paid_count) || 0,
    "subscription.nextChargeAt": at(subscription?.charge_at),
    "subscription.raw": {
      id: subscription?.id,
      status: subscription?.status,
      plan_id: subscription?.plan_id,
      paid_count: subscription?.paid_count,
      remaining_count: subscription?.remaining_count,
      total_count: subscription?.total_count,
      charge_at: subscription?.charge_at,
      current_end: subscription?.current_end,
      ended_at: subscription?.ended_at,
    },
  };

  /* Written once, the first time Razorpay reports the mandate live, and never
     moved afterwards — "giving since March" is a fact about the pledge, not
     about the most recent webhook to mention it. */
  if (status === "active") {
    update["subscription.activatedAt"] =
      at(subscription?.start_at) || at(subscription?.current_start) || new Date();
    update["subscription.failureMessage"] = null;
  }

  if (status === "cancelled" || status === "completed") {
    update["subscription.cancelledAt"] = at(subscription?.ended_at) || new Date();
    update["subscription.cancelledBy"] = cancelledBy || "razorpay";
  }

  return update;
}
