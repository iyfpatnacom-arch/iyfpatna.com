import { NextResponse } from "next/server";
import { z } from "zod";
import { dbConnect } from "@/lib/db/connect";
import { getFlag } from "@/lib/flags";
import { getOptionalAuth } from "@/lib/auth-config";
import NityaPledge from "@/models/NityaPledge";
import {
  MAX_PLEDGE,
  NITYA_ORDER_PREFIX,
  NITYA_TEST_FLAG,
  isTestPledge,
  isValidPledge,
  perDayFor,
  tierFor,
} from "@/lib/donations/nitya";
import { normalizePhone, PHONE_PATTERN } from "@/lib/courses/phone";
import { extractPincode, hasPincode } from "@/lib/donations/address";
import { generateOrderId } from "@/lib/payments/order-id";
import { orderToken, pledgeStatusPath } from "@/lib/payments/order-link";
import { gatewayConfig, paymentMode } from "@/lib/payments/gateways";
import {
  buildSubscriptionCheckout,
  createSubscription,
  planForAmount,
} from "@/lib/payments/subscriptions";
import { check, clientKey } from "@/lib/rate-limit";

/**
 * Setting up a monthly pledge: the row, the plan, the mandate, in that order.
 *
 * Unlike a one-time donation, this is *one* route rather than a create
 * followed by an initiate. That asymmetry is deliberate and it is worth saying
 * why, because the two-step shape elsewhere on this site is load-bearing.
 *
 * A donation is split in two so a donor whose card was declined can finish
 * paying from the status page without typing their address again — the row
 * outlives the failed attempt and a second checkout is opened against the
 * same order. A mandate has no such retry: if authorisation fails there is
 * nothing to pay a second time, there is a standing instruction that was never
 * registered, and the way to try again is a new mandate on the same plan. The
 * pledge row still outlives the attempt (that is what makes the "finish
 * setting up" link on the pledge page work), but there is no amount in flight
 * to protect from being charged twice, which is the entire thing the split
 * exists to prevent.
 *
 * The amount is the donor's to choose and so is the one number that comes from
 * the request. It is not taken as given: `MIN_PLEDGE`/`MAX_PLEDGE` and whole
 * rupees are enforced here, the plan is priced from the validated figure, and
 * the mandate is priced from the plan — the browser never names a paise value
 * that reaches Razorpay. The single exception is the ₹1 test rung, which is
 * below the floor and is let through only while a database flag says so; the
 * check for it is in the handler, next to the one that closes donations.
 */

/* A PAN, as the Income Tax Department issues them. Shape only — see the same
   note on /api/donations/create. */
const PAN_PATTERN = /^[A-Z]{5}\d{4}[A-Z]$/;

const bodySchema = z.object({
  /* The floor is NOT enforced here, only the ceiling and whole rupees. There
     are two legal floors — ₹100 for a pledge and ₹1 for the test rung — and
     which one applies depends on a flag this schema cannot read. `isValidPledge`
     below decides, after the flag has been read, and it is the only thing that
     decides; a schema that let ₹1 through is not the same as a route that
     accepts it. */
  amount: z.coerce.number().int().min(1).max(MAX_PLEDGE),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(120),
  phone: z
    .string()
    .transform(normalizePhone)
    .refine((v) => PHONE_PATTERN.test(v)),
  /* One box, PIN inside it, read back out here — see `lib/donations/address.js`.
     It is asked for on a pledge for the same reason it is asked for on a gift:
     every monthly charge this mandate produces carries an 80G receipt, and a
     receipt needs an address. Asking once here is what spares the donor being
     asked twelve times a year. */
  address: z.string().trim().min(10).max(300).refine(hasPincode),
  pan: z.preprocess(
    (value) => {
      const pan = String(value ?? "")
        .trim()
        .toUpperCase();
      return pan === "" ? undefined : pan;
    },
    z
      .string()
      .refine((v) => PAN_PATTERN.test(v))
      .optional(),
  ),
  locale: z.enum(["hi", "en"]).default("hi"),
});

function fail(status, error, headers) {
  return NextResponse.json({ ok: false, error }, { status, headers });
}

/** `_fbp` and `_fbc` as the Meta Pixel wrote them — see /api/donations/create. */
function fbCookies(request) {
  const fbp = request.cookies.get("_fbp")?.value;
  const fbc = request.cookies.get("_fbc")?.value;
  return {
    ...(fbp ? { fbp: fbp.slice(0, 200) } : {}),
    ...(fbc ? { fbc: fbc.slice(0, 300) } : {}),
  };
}

export async function POST(request) {
  /* Tighter than the donation form's twenty. A family giving twice from one
     phone on a festival evening is normal; a family setting up four standing
     orders in ten minutes is not, and each attempt here registers a plan and a
     mandate on the temple's Razorpay account. */
  const limit = check(clientKey(request, "nitya"), {
    limit: 6,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.allowed) {
    return fail(429, "rate_limited", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, "invalid");
  const data = parsed.data;

  /* The same switch that closes one-time giving closes this. A temple that has
     stopped taking donations during an audit must not still be registering ten
     year mandates. */
  if (!(await getFlag("donations.open", true))) return fail(403, "closed");

  /*
   * The ₹1 rung, and the only door to it.
   *
   * A test pledge is a real mandate on the temple's real Razorpay account, so
   * the browser asking for one proves nothing: this is the check, it runs
   * server-side, and it runs before a plan or a subscription is created. With
   * `donations.nitya_test_tier` off — which is how it ships and how it should
   * sit between test runs — ₹1 is simply an amount below the floor and this
   * route answers exactly as it would to any other under-floor request.
   */
  const test = isTestPledge(data.amount);
  const testTierOpen = test && (await getFlag(NITYA_TEST_FLAG, false));
  if (!isValidPledge(data.amount, { test: testTierOpen })) return fail(400, "invalid");

  /*
   * A mandate cannot be simulated.
   *
   * Everything else on this site falls back to `paymentMode() === "simulate"`
   * on a machine with no gateway keys, so the whole flow down to the receipt
   * can be exercised on localhost. There is nothing to simulate here: the
   * artefact this route produces is an authorisation held by Razorpay and a
   * bank, and a fake one would be a pledge page promising a donor that money
   * will be collected every month by something that does not exist.
   *
   * So on a machine without keys this says so plainly and the page offers the
   * one-time donation instead, which does simulate.
   */
  const config = gatewayConfig("razorpay");
  if (!config) {
    return fail(503, paymentMode() === "simulate" ? "not_simulated" : "payment_unavailable");
  }

  try {
    await dbConnect();

    const { userId } = await getOptionalAuth();
    const tier = tierFor(data.amount);

    /* Always a new pledge, never a reused pending one — the same call
       `/api/donations/create` makes, and for a sharper reason: somebody may
       genuinely want two standing orders (one in their own name, one in a
       parent's), and folding those together would silently halve what they
       meant to give. Abandoned pledges stay `pending`, are never counted, and
       hold a mandate nobody authorised, which charges nothing. */
    const orderId = await generateOrderId(NITYA_ORDER_PREFIX);

    const pledge = await NityaPledge.create({
      orderId,
      amount: data.amount,
      perDay: perDayFor(data.amount),
      currency: "INR",
      tierKey: tier?.key || null,
      /* Only ever true behind the flag checked above — see `models/NityaPledge`
         for why this is stored rather than inferred from the amount. */
      ...(testTierOpen ? { test: true } : {}),
      name: data.name,
      email: data.email,
      phone: data.phone,
      address: data.address,
      pincode: extractPincode(data.address),
      ...(data.pan ? { pan: data.pan } : {}),
      ...(userId ? { clerkId: userId } : {}),
      locale: data.locale,
      meta: {
        userAgent: request.headers.get("user-agent")?.slice(0, 300) || null,
        /* Taken here and nowhere else — this request is the last same-site
           moment in a pledge. See the same block on /api/donations/create. */
        ...fbCookies(request),
      },
    });

    /*
     * The plan, then the mandate.
     *
     * Both before anything is returned to the browser, and both recorded on
     * the row before the donor is sent to authorise: a mandate registered with
     * Razorpay that this database has never heard of is the one failure mode
     * with no way back, because the webhook that reports its first charge
     * would arrive naming a pledge that does not exist.
     */
    const plan = await planForAmount(data.amount, { config });
    const subscription = await createSubscription(
      {
        orderId: pledge.orderId,
        planId: plan.id,
        notes: { perDay: String(pledge.perDay), tier: tier?.key || "custom" },
      },
      { lang: data.locale, config },
    );

    await NityaPledge.updateOne(
      { orderId: pledge.orderId },
      {
        $set: {
          "subscription.subscriptionId": subscription.id,
          "subscription.planId": plan.id,
          "subscription.planAmount": plan.item?.amount ?? null,
          "subscription.totalMonths": subscription.total_count ?? null,
          "subscription.status": "pending",
          /* Razorpay's own hosted authorisation page. Kept as the fallback
             the pledge page offers when the in-page checkout will not open —
             a mandate half set up is worth one more route to finishing. */
          "subscription.shortUrl": subscription.short_url || null,
        },
      },
    );

    const [token, statusUrl] = await Promise.all([
      orderToken(pledge.orderId),
      pledgeStatusPath(pledge.orderId, data.locale),
    ]);

    return NextResponse.json(
      {
        ok: true,
        orderId: pledge.orderId,
        token,
        statusUrl,
        /* The checkout options, minted here rather than by a second round
           trip: there is no retry to protect and no gateway to choose
           between, so a second request would be latency spent on nothing. */
        checkout: buildSubscriptionCheckout(
          {
            orderId: pledge.orderId,
            description: `Nitya Seva — ₹${pledge.amount}/month`,
            prefill: { name: pledge.name, email: pledge.email, phone: pledge.phone },
          },
          subscription,
          { lang: data.locale, config },
        ),
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[nitya] could not set up the pledge", error);
    return fail(500, "generic");
  }
}
