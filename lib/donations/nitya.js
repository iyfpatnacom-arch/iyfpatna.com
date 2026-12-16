import { NITYA_SEVA, NITYA_SEVA_TIERS } from "@/lib/site-config";

/**
 * What a monthly pledge is allowed to be — the half of it the browser may know.
 *
 * Kept free of server-only imports for the same reason `sevas.js` is: the
 * pledge form shows a running "₹X a day" as the donor types a custom amount,
 * and the create route validates the same amount again before a mandate is
 * registered with Razorpay. Both must apply one rule, and the only way to be
 * sure of that is for both to call these functions.
 *
 * Nothing here is the authority on what is charged. The stored pledge is, and
 * the Razorpay plan built from it is what the bank actually acts on — see
 * `app/api/donations/nitya/create`.
 */

/**
 * The order-ID prefix for pledges: NS-101, NS-102.
 *
 * Reserved, and deliberately not `DN`. A pledge is not a donation: it is the
 * mandate that *produces* donations, one a month, each of which gets a `DN`
 * row and an 80G receipt of its own (see the webhook). Two prefixes keep the
 * two countable apart — "how many donors gave in March" and "how many donors
 * are pledged" are different questions and the temple asks both.
 */
export const NITYA_ORDER_PREFIX = NITYA_SEVA.orderPrefix;

/** The divisor behind every per-day figure on the page. */
export const DAYS_PER_MONTH = NITYA_SEVA.daysPerMonth;

/**
 * The floor and the ceiling of a monthly pledge, in rupees.
 *
 * The floor is ₹100 rather than the ₹11 a one-time gift may be, and that is
 * not the temple being greedy. A mandate costs a gateway fee every month for
 * as long as it runs, and a ₹30 standing order spends a meaningful share of
 * itself on being collected — somebody who wants to give ₹30 is better served
 * by the one-tap donation on /donate, which is linked from this page and
 * keeps all of it.
 *
 * The ceiling is a typo guard, not a limit on generosity, and it is lower
 * than a one-time gift's for a reason that matters more here: this amount
 * repeats. A stray zero on a single donation is a refund; a stray zero on a
 * mandate is a refund every month until somebody notices. Anyone meaning to
 * pledge more than this is exactly the donor the temple wants on the phone,
 * and the helpline is on the page.
 */
export const MIN_PLEDGE = 100;
export const MAX_PLEDGE = 100000;

/**
 * The ₹1 test pledge, and the flag that is the only thing standing between it
 * and the public page.
 *
 * A mandate is the one flow on this site that cannot be simulated — there is
 * no fake bank to hold a standing instruction, so `/api/donations/nitya/create`
 * refuses outright on a machine with no gateway keys. The only way to watch an
 * authorisation, a `subscription.charged` webhook and the first receipt happen
 * for real is to let a real one happen, and ₹1 a month is the cheapest real
 * one Razorpay will register.
 *
 * It is a rung below `MIN_PLEDGE` on purpose, so there is no chance of a donor
 * reaching it by typing: the custom box is still floored at ₹100 and the
 * create route still rejects ₹1 on its own. The amount is only ever allowed
 * when the caller says it is a test *and* `donations.nitya_test_tier` is on in
 * the database, which is a switch on /admin/flags and nothing a visitor can
 * reach. Left off, this constant is unreachable from the browser.
 */
export const TEST_PLEDGE_AMOUNT = 1;
export const NITYA_TEST_FLAG = "donations.nitya_test_tier";

/**
 * Whole rupees only: paise in a standing order is never what anyone meant.
 *
 * `test` opens the one hole in the floor, and both sides of the wire pass it:
 * the dialog so the ₹1 card's own form does not reject itself, the create
 * route so the ₹1 that arrives is only accepted while the flag says so. The
 * default is the strict rule, so any caller that forgets the option gets the
 * floor rather than the exception.
 */
export function isValidPledge(value, { test = false } = {}) {
  const amount = Number(value);
  if (!Number.isInteger(amount)) return false;
  if (test && amount === TEST_PLEDGE_AMOUNT) return true;
  return amount >= MIN_PLEDGE && amount <= MAX_PLEDGE;
}

/** Whether an amount is the test rung, whatever the flag currently says. */
export function isTestPledge(value) {
  return Number(value) === TEST_PLEDGE_AMOUNT;
}

/** The published tiers, newest reader first — ₹11 a day upward. */
export const NITYA_TIERS = NITYA_SEVA_TIERS;

/** The tier a monthly amount lands on exactly, or null for a custom pledge. */
export function tierFor(amount) {
  return NITYA_TIERS.find((tier) => tier.amount === Number(amount)) || null;
}

export function defaultTier() {
  return NITYA_TIERS.find((tier) => tier.featured) || NITYA_TIERS[0];
}

/**
 * What a monthly amount works out to a day.
 *
 * Exact for a published tier, because the tiers are built the other way round
 * — ₹330 is thirty elevens, not eleven-ish. For a custom amount it rounds to
 * the nearest rupee, and `isExactPerDay` below is what lets the page say "₹17
 * a day" where that is true and "about ₹17 a day" where it is not. A temple
 * that rounds ₹520 up to "₹18 a day" has told the donor something slightly
 * untrue about their own money, which is a cheap thing to get right.
 */
export function perDayFor(amount) {
  return Math.round((Number(amount) || 0) / DAYS_PER_MONTH);
}

/** Whether `perDayFor` divided cleanly, so the page can drop its "about". */
export function isExactPerDay(amount) {
  return Number(amount) % DAYS_PER_MONTH === 0;
}

/** What a pledge comes to over twelve months — the figure a donor checks. */
export function yearlyFor(amount) {
  return (Number(amount) || 0) * 12;
}

/**
 * The monthly amount closest to a daily figure the donor named.
 *
 * Used only by the `?pledge=` deep link, which is written in rupees-per-day
 * because that is the number printed on a poster. Thirty times it is the
 * charge, and `isValidPledge` still decides whether it is allowed.
 */
export function monthlyForPerDay(perDay) {
  return Math.round(Number(perDay) || 0) * DAYS_PER_MONTH;
}

/**
 * The statuses a pledge can be in, as this site stores them.
 *
 * A deliberately smaller set than Razorpay's. Razorpay distinguishes
 * `created` from `authenticated` from `active`, and a donor does not care:
 * either the mandate is set up or it is not. What a donor does care about is
 * `halted` — the bank refused a monthly charge enough times that Razorpay
 * stopped trying — because that is the one state they have to act on, and the
 * one a temple must never quietly show as "active".
 *
 *   pending    created, the mandate not yet authorised by the bank
 *   active     running; a charge is expected on `nextChargeAt`
 *   halted     charges failed; the donor must re-authorise to continue
 *   cancelled  stopped, by the donor or by the temple
 *   completed  ran its full `totalMonths` without being cancelled
 */
export const PLEDGE_STATUSES = ["pending", "active", "halted", "cancelled", "completed"];

/** Whether a pledge is one the donor can still stop. */
export function isCancellable(status) {
  return status === "pending" || status === "active" || status === "halted";
}

/** Whether a pledge is one the temple should count as live income. */
export function isLive(status) {
  return status === "active";
}
