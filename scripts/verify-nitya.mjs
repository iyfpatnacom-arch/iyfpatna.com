/**
 * Checks the parts of nitya seva that cannot be read and judged correct.
 *
 * Most of this feature is reviewable by eye. Three pieces of it are not, and
 * all three fail in ways that look entirely fine from the outside:
 *
 *   The idempotency gate. Razorpay delivers `subscription.charged` more than
 *   once as a matter of course — it retries anything that is not a 2xx — and a
 *   gate that does not hold produces a second donation row with a second 80G
 *   receipt number, for money that arrived once. Nothing errors. The temple
 *   finds out when it reports the same rupees to the Income Tax Department
 *   twice under one donor's PAN.
 *
 *   The per-day arithmetic. Every tier claims that thirty of its daily figure
 *   is its monthly charge, and the page prints both numbers next to each
 *   other. A tier whose amount drifted from its `perDay` would be the temple
 *   publishing arithmetic a donor can check and find wrong.
 *
 *   The late-event guard. Razorpay can deliver an older event after a newer
 *   one, and a pledge that flickered back to "active" after the donor stopped
 *   it would be this site telling somebody their standing order is still
 *   running when it is not.
 *
 * So each is exercised against a real database — mongodb-memory-server is a
 * real mongod, so the writes and the conditional updates really happen, and a
 * throwaway one, so this can never touch the temple's data. Nothing here calls
 * Razorpay: the subscription entities below are the shapes its API actually
 * returns, which were taken from live test-mode responses.
 *
 * Run with `npm run verify:nitya`.
 */
import zlib from "node:zlib";

import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import NityaPledge from "../models/NityaPledge.js";
import Donation from "../models/Donation.js";
import { dbConnect } from "../lib/db/connect.js";
import {
  DAYS_PER_MONTH,
  MAX_PLEDGE,
  MIN_PLEDGE,
  NITYA_TIERS,
  TEST_PLEDGE_AMOUNT,
  isCancellable,
  isExactPerDay,
  isValidPledge,
  monthlyForPerDay,
  perDayFor,
  tierFor,
  yearlyFor,
} from "../lib/donations/nitya.js";
import {
  mapSubscriptionStatus,
  subscriptionUpdate,
} from "../lib/payments/subscriptions.js";
import { applySubscription, recordCharge } from "../lib/donations/nitya-settle.js";
import { buildDonationReceipt } from "../lib/donations/receipt.js";

let failures = 0;

function check(name, actual, expected) {
  const ok = Object.is(actual, expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? "  ok  " : " FAIL "} ${name}${
      ok ? "" : `\n         expected ${expected}\n         actual   ${actual}`
    }`,
  );
}

/**
 * The strings a pdf-lib PDF actually draws.
 *
 * Content streams are deflated and the text is written as hex — `<48656c6c6f>
 * Tj` — so neither a grep over the file nor a naive `(...)\s*Tj` scan finds
 * anything, and both come back looking like a receipt with no text on it
 * rather than an extractor that cannot read one.
 *
 * Copied from `verify-gita.mjs` rather than shared, for the reason given
 * there: a check script that imports its assertions from another check script
 * fails silently in two places at once.
 */
function drawnText(bytes) {
  const buf = Buffer.from(bytes);
  const raw = buf.toString("latin1");

  let streams = "";
  const re = /\/Length (\d+)[\s\S]{0,300}?stream\r?\n/g;
  let match;
  while ((match = re.exec(raw))) {
    const start = match.index + match[0].length;
    const slice = buf.subarray(start, start + Number(match[1]));
    try {
      streams += zlib.inflateSync(slice).toString("latin1");
    } catch {
      streams += slice.toString("latin1");
    }
  }

  return [...streams.matchAll(/(?:\(([^)]*)\)|<([0-9A-Fa-f\s]+)>)\s*Tj/g)]
    .map((hit) =>
      hit[1] === undefined
        ? Buffer.from(hit[2].replace(/\s+/g, ""), "hex").toString("latin1")
        : hit[1],
    )
    .join(" | ");
}

/** Every phrase that must appear on a document, checked one by one. */
function checkSays(label, text, phrases) {
  for (const phrase of phrases) {
    check(`${label}: "${phrase}"`, text.includes(phrase), true);
  }
}

function checkTrue(name, value) {
  check(name, Boolean(value), true);
}

/* ---- 1. The published price list ---------------------------------------- */

function verifyTiers() {
  console.log("\nThe price list");

  for (const tier of NITYA_TIERS) {
    /* The claim every card makes, checked rather than trusted. */
    check(
      `${tier.key}: ₹${tier.perDay}/day × ${DAYS_PER_MONTH} = ₹${tier.amount}`,
      tier.perDay * DAYS_PER_MONTH,
      tier.amount,
    );
    /* And the inverse, which is what the page actually renders from. */
    check(`${tier.key}: reads back as ₹${tier.perDay}/day`, perDayFor(tier.amount), tier.perDay);
    checkTrue(`${tier.key}: prints without an "about"`, isExactPerDay(tier.amount));
    checkTrue(`${tier.key}: is an acceptable pledge`, isValidPledge(tier.amount));
    check(`${tier.key}: a year comes to ₹${tier.amount * 12}`, yearlyFor(tier.amount), tier.amount * 12);
    check(`${tier.key}: found by amount`, tierFor(tier.amount)?.key, tier.key);
  }

  /* Exactly one recommended tier — two badges would be the page recommending
     two things, which is recommending nothing. */
  check("one featured tier", NITYA_TIERS.filter((t) => t.featured).length, 1);

  console.log("\nCustom amounts");
  /* A custom amount that does not divide is the case the "about" exists for. */
  check("₹500 is about ₹17 a day", perDayFor(500), 17);
  check("₹500 is not exact", isExactPerDay(500), false);
  check("₹330 is exact", isExactPerDay(330), true);
  /* The poster deep link: ?pledge=7 means ₹7 a day. */
  check("?pledge=7 becomes ₹210 a month", monthlyForPerDay(7), 210);

  console.log("\nThe floor and the ceiling");
  check("the floor is allowed", isValidPledge(MIN_PLEDGE), true);
  check("a rupee under the floor is not", isValidPledge(MIN_PLEDGE - 1), false);
  check("the ceiling is allowed", isValidPledge(MAX_PLEDGE), true);
  check("a rupee over the ceiling is not", isValidPledge(MAX_PLEDGE + 1), false);
  check("paise are refused", isValidPledge(330.5), false);
  check("zero is refused", isValidPledge(0), false);
  check("a negative is refused", isValidPledge(-330), false);

  /* The ₹1 test rung. The point of these is that the exception is exactly one
     amount wide and closed unless the caller opens it — the create route is
     what reads the flag, but if this rule leaked the flag would not matter. */
  console.log("\nThe ₹1 test rung");
  check("₹1 is refused by default", isValidPledge(TEST_PLEDGE_AMOUNT), false);
  check(
    "₹1 is allowed to a test caller",
    isValidPledge(TEST_PLEDGE_AMOUNT, { test: true }),
    true,
  );
  check(
    "₹2 is still refused to a test caller",
    isValidPledge(TEST_PLEDGE_AMOUNT + 1, { test: true }),
    false,
  );
  check(
    "the floor is still refused from below, test or not",
    isValidPledge(MIN_PLEDGE - 1, { test: true }),
    false,
  );
  check(
    "the ceiling still holds for a test caller",
    isValidPledge(MAX_PLEDGE + 1, { test: true }),
    false,
  );
  check("the test rung is below the floor", TEST_PLEDGE_AMOUNT < MIN_PLEDGE, true);
}

/* ---- 2. Collapsing Razorpay's statuses ----------------------------------- */

function verifyStatuses() {
  console.log("\nRazorpay's statuses, as this site stores them");

  check("created → pending", mapSubscriptionStatus("created"), "pending");
  check("pending → pending", mapSubscriptionStatus("pending"), "pending");
  /* The mandate is approved but nothing is charged yet. Active from the
     donor's side; the page still reads `collected.count` before it thanks
     anybody for money. */
  check("authenticated → active", mapSubscriptionStatus("authenticated"), "active");
  check("active → active", mapSubscriptionStatus("active"), "active");
  check("halted → halted", mapSubscriptionStatus("halted"), "halted");
  /* Neither this site nor the donor can pause one, so a paused mandate was
     stopped by hand in the dashboard and needs the same attention. */
  check("paused → halted", mapSubscriptionStatus("paused"), "halted");
  check("cancelled → cancelled", mapSubscriptionStatus("cancelled"), "cancelled");
  check("expired → cancelled", mapSubscriptionStatus("expired"), "cancelled");
  check("completed → completed", mapSubscriptionStatus("completed"), "completed");
  check("nonsense → pending", mapSubscriptionStatus("banana"), "pending");
  check("missing → pending", mapSubscriptionStatus(undefined), "pending");

  console.log("\nWhich statuses can still be stopped");
  check("pending can", isCancellable("pending"), true);
  check("active can", isCancellable("active"), true);
  check("halted can", isCancellable("halted"), true);
  check("cancelled cannot", isCancellable("cancelled"), false);
  check("completed cannot", isCancellable("completed"), false);

  console.log("\nThe update it writes");
  const update = subscriptionUpdate({
    id: "sub_TEST",
    status: "active",
    plan_id: "plan_TEST",
    paid_count: 3,
    charge_at: 1800000000,
    start_at: 1790000000,
    total_count: 120,
  });
  /* Dotted paths, so one webhook's write cannot blank what another set —
     `planId` and `planAmount` are written once at creation and must survive. */
  check("writes the status by path", update["subscription.status"], "active");
  check("carries Razorpay's own count", update["subscription.paidCount"], 3);
  checkTrue(
    "turns charge_at into a Date",
    update["subscription.nextChargeAt"] instanceof Date,
  );
  check(
    "next charge is the right instant",
    update["subscription.nextChargeAt"].toISOString(),
    new Date(1800000000 * 1000).toISOString(),
  );
  checkTrue("never writes planId", !("subscription.planId" in update));
  checkTrue("never writes planAmount", !("subscription.planAmount" in update));
  check(
    "clears a stale failure on going active",
    update["subscription.failureMessage"],
    null,
  );
}

/* ---- 3. Against a real database ------------------------------------------ */

/** One Razorpay subscription entity, shaped as the API returns them. */
function subscription(overrides = {}) {
  return {
    id: "sub_VERIFY1",
    entity: "subscription",
    plan_id: "plan_VERIFY1",
    status: "active",
    paid_count: 1,
    remaining_count: 119,
    total_count: 120,
    charge_at: 1800000000,
    start_at: 1790000000,
    notes: { orderId: "NS-101", kind: "nitya" },
    ...overrides,
  };
}

/** One captured subscription payment, as `subscription.charged` carries it. */
function payment(overrides = {}) {
  return {
    id: "pay_VERIFY1",
    status: "captured",
    method: "upi",
    amount: 33000,
    currency: "INR",
    vpa: "donor@okaxis",
    acquirer_data: { rrn: "123456789012", upi_transaction_id: "UPI123" },
    created_at: 1790000100,
    ...overrides,
  };
}

async function makePledge(orderId = "NS-101", overrides = {}) {
  return NityaPledge.create({
    orderId,
    amount: 330,
    perDay: 11,
    currency: "INR",
    tierKey: "d11",
    name: "Verify Donor",
    email: "verify@example.com",
    phone: "9000000000",
    address: "12 Test Lane, Patna, Bihar 800001",
    pincode: "800001",
    pan: "ABCDE1234F",
    locale: "hi",
    subscription: {
      status: "pending",
      subscriptionId: "sub_VERIFY1",
      planId: "plan_VERIFY1",
      planAmount: 33000,
      totalMonths: 120,
    },
    ...overrides,
  });
}

async function verifyActivation() {
  console.log("\nActivating a mandate");

  await makePledge();
  const active = await applySubscription("NS-101", subscription());

  check("the pledge goes active", active.subscription.status, "active");
  checkTrue("it records when", Boolean(active.subscription.activatedAt));
  /* The welcome email is claimed by the first writer to see it live, so a
     callback and a webhook racing produce one mail rather than two. The claim
     is the timestamp, deliberately not `welcomeSent` — with Resend
     unconfigured the mail is logged rather than delivered, so `welcomeSent`
     is honestly false here while the claim still holds. That is the exact
     distinction this check exists for: the two were once one field, and the
     mail went out on every single webhook delivery. */
  checkTrue("the welcome email is claimed", Boolean(active.notifications.welcomeClaimedAt));
  check("but not reported as delivered", active.notifications.welcomeSent, false);
  check(
    "the plan survives the write",
    active.subscription.planId,
    "plan_VERIFY1",
  );
  check("so does its price", active.subscription.planAmount, 33000);

  /* A second delivery of the same event must not send a second welcome. */
  await applySubscription("NS-101", subscription());
  const after = await NityaPledge.findOne({ orderId: "NS-101" }).lean();
  const welcomes = (after.notifications.attempts || []).filter(
    (a) => a.kind === "welcome",
  );
  check("only one welcome email is ever attempted", welcomes.length, 1);

  /* A mandate from somebody else's integration names no pledge of ours. */
  const stranger = await applySubscription("NS-999", subscription());
  check("an unknown pledge is left alone", stranger, null);
}

async function verifyCharge() {
  console.log("\nRecording a monthly charge");

  const donationOrderId = await recordCharge("NS-101", payment(), subscription());
  checkTrue("a donation is created", Boolean(donationOrderId));

  const donation = await Donation.findOne({ orderId: donationOrderId }).lean();
  checkTrue("it is an ordinary donation row", Boolean(donation));
  check("priced from the payment", donation.amount, 330);
  check("settled as paid", donation.payment.status, "success");
  check("attributed to Razorpay", donation.payment.provider, "razorpay");
  check("carries the payment id", donation.payment.trackingId, "pay_VERIFY1");
  check("named as UPI AutoPay", donation.payment.paymentMode, "UPI AutoPay");
  check("no amount mismatch", donation.payment.amountMismatch, false);
  /* The seva key is the one every existing report groups by — this is what
     makes recurring money count without anything being taught about it. */
  check("filed under nitya seva", donation.sevaKey, "nitya_seva");
  check("and its slug", donation.sevaSlug, "nitya-seva");
  /* The donor's details, copied from the pledge as it stands now. */
  check("the donor's name", donation.name, "Verify Donor");
  check("their PAN, for Form 10BE", donation.pan, "ABCDE1234F");
  check("their address, for the receipt", donation.pincode, "800001");
  /* And the trail back to the mandate. */
  check("the trail back", donation.recurring.pledgeOrderId, "NS-101");
  check("the mandate it came from", donation.recurring.subscriptionId, "sub_VERIFY1");
  check("which month it was", donation.recurring.cycle, 1);

  const pledge = await NityaPledge.findOne({ orderId: "NS-101" }).lean();
  check("the pledge counts one charge", pledge.collected.count, 1);
  check("and the rupees", pledge.collected.amount, 330);
  check("and links the receipt", pledge.collected.lastDonationOrderId, donationOrderId);

  console.log("\nThe same charge, delivered again");
  const repeat = await recordCharge("NS-101", payment(), subscription());
  check("records nothing the second time", repeat, null);
  check(
    "still exactly one donation",
    await Donation.countDocuments({ "recurring.pledgeOrderId": "NS-101" }),
    1,
  );
  const unchanged = await NityaPledge.findOne({ orderId: "NS-101" }).lean();
  check("the tally is untouched", unchanged.collected.count, 1);
  check("and so are the rupees", unchanged.collected.amount, 330);

  console.log("\nNext month");
  const second = await recordCharge(
    "NS-101",
    payment({ id: "pay_VERIFY2", created_at: 1792600000 }),
    subscription({ paid_count: 2 }),
  );
  checkTrue("a different payment is recorded", Boolean(second));
  check(
    "now two donations",
    await Donation.countDocuments({ "recurring.pledgeOrderId": "NS-101" }),
    2,
  );
  const twice = await NityaPledge.findOne({ orderId: "NS-101" }).lean();
  check("two charges counted", twice.collected.count, 2);
  check("₹660 collected", twice.collected.amount, 660);
  const secondRow = await Donation.findOne({ orderId: second }).lean();
  check("and it is month two", secondRow.recurring.cycle, 2);

  /*
   * The 80G receipt for a collection.
   *
   * Drawn by the same builder a one-time gift uses, which is the point — the
   * donor and their assessing officer must see one document, not two formats.
   * What is checked here is only the part that is specific to a mandate: the
   * month and the pledge it belongs to. Without them twelve receipts for the
   * same seva, same donor and same amount are indistinguishable, and the one
   * failure this cannot be eyeballed for is a receipt that quietly claims to
   * be a different month than it is.
   */
  console.log("\nThe receipt for a collection");
  const receipt = await buildDonationReceipt(secondRow);
  checkTrue("it is a PDF", receipt.pdf.length > 1000);
  check("named after the donation", receipt.filename, `Receipt-${second}.pdf`);
  const receiptText = drawnText(receipt.pdf);
  checkSays("receipt", receiptText, [
    "Pledge number",
    "NS-101",
    "Collection",
    "Month 2",
    "standing instruction",
    /* Still the ordinary donation receipt underneath. */
    "80G",
    second,
    "Verify Donor",
    "ABCDE1234F",
  ]);

  /* A one-time gift must not pick up any of it. */
  const oneTime = { ...secondRow, recurring: undefined };
  const plainText = drawnText((await buildDonationReceipt(oneTime)).pdf);
  check("a one-time gift names no pledge", plainText.includes("Pledge number"), false);
  check("and no month", plainText.includes("Collection"), false);

  console.log("\nWhat is not money");
  const failed = await recordCharge(
    "NS-101",
    payment({ id: "pay_FAILED", status: "failed" }),
    subscription(),
  );
  check("a failed charge writes no donation", failed, null);
  const authorized = await recordCharge(
    "NS-101",
    payment({ id: "pay_AUTH", status: "authorized" }),
    subscription(),
  );
  check("nor does an uncaptured one", authorized, null);
  check(
    "still two donations",
    await Donation.countDocuments({ "recurring.pledgeOrderId": "NS-101" }),
    2,
  );
}

async function verifyMismatch() {
  console.log("\nA charge for the wrong amount");

  await makePledge("NS-102", { subscription: { subscriptionId: "sub_VERIFY2" } });
  /* The money has already left the donor's account, so the row must exist and
     say so — but it is flagged for an admin to reconcile. */
  const orderId = await recordCharge(
    "NS-102",
    payment({ id: "pay_WRONG", amount: 99900 }),
    subscription({ id: "sub_VERIFY2", notes: { orderId: "NS-102", kind: "nitya" } }),
  );
  const donation = await Donation.findOne({ orderId }).lean();
  checkTrue("it is still recorded", Boolean(donation));
  check("at what was actually charged", donation.amount, 999);
  check("and flagged", donation.payment.amountMismatch, true);
  check("while still counting as money", donation.payment.status, "success");
}

async function verifyLateEvents() {
  console.log("\nA late event after a cancellation");

  await makePledge("NS-103", {
    subscription: {
      status: "active",
      subscriptionId: "sub_VERIFY3",
      planId: "plan_VERIFY1",
      planAmount: 33000,
    },
    notifications: { welcomeSent: true },
  });

  await applySubscription(
    "NS-103",
    subscription({
      id: "sub_VERIFY3",
      status: "cancelled",
      ended_at: 1795000000,
      notes: { orderId: "NS-103", kind: "nitya" },
    }),
    { cancelledBy: "donor" },
  );
  const stopped = await NityaPledge.findOne({ orderId: "NS-103" }).lean();
  check("the pledge is stopped", stopped.subscription.status, "cancelled");
  check("by the donor", stopped.subscription.cancelledBy, "donor");

  /* Razorpay delivers last month's `charged` after this month's `cancelled`.
     The money-bearing fields are taken; the status is not. */
  const late = await applySubscription(
    "NS-103",
    subscription({
      id: "sub_VERIFY3",
      status: "active",
      paid_count: 4,
      notes: { orderId: "NS-103", kind: "nitya" },
    }),
  );
  check("a late event cannot un-cancel it", late.subscription.status, "cancelled");
  check("but its count is still taken", late.subscription.paidCount, 4);
}

/* ---- run ----------------------------------------------------------------- */

async function main() {
  verifyTiers();
  verifyStatuses();

  const mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  await dbConnect();

  try {
    await verifyActivation();
    await verifyCharge();
    await verifyMismatch();
    await verifyLateEvents();
  } finally {
    await mongoose.disconnect();
    await mongod.stop();
  }

  console.log(
    failures ? `\n${failures} check(s) failed.\n` : "\nAll nitya seva checks passed.\n",
  );
  process.exit(failures ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
