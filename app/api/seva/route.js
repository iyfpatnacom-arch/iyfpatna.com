import { NextResponse } from "next/server";
import { z } from "zod";
import { dbConnect } from "@/lib/db/connect";
import { getFlag } from "@/lib/flags";
import { getOptionalAuth } from "@/lib/auth-config";
import SevaVolunteer from "@/models/SevaVolunteer";
import { normalizePhone, PHONE_PATTERN } from "@/lib/courses/phone";
import {
  AGE_MAX,
  AGE_MIN,
  DAYS_MAX,
  DAYS_MIN,
  HOURS_MAX,
  HOURS_MIN,
  SEVA_AREAS,
  SEVA_AVAILABILITY,
  SEVA_GENDERS,
} from "@/lib/seva/fields";
import { check, clientKey } from "@/lib/rate-limit";

/**
 * POST /api/seva — somebody offers to help.
 *
 * Public and unauthenticated, because it is reached by scanning a poster. That
 * makes it a trust boundary: everything is parsed, the phone is normalised to
 * the same ten digits the rest of the site stores, and it is rate limited by
 * IP — a form with no CAPTCHA behind a printed QR code will be found by a bot
 * eventually, and the cost of that is a coordinator's list full of junk.
 *
 * The limit is per ten minutes and generous, because a stall at a festival
 * puts twenty people through one phone's hotspot.
 */
const optionalText = (max) =>
  z.preprocess((value) => String(value ?? "").trim(), z.string().max(max));

const bodySchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .transform(normalizePhone)
    .refine((value) => PHONE_PATTERN.test(value)),
  /* Optional, unlike the rest of the contact details. A volunteer standing in
     the temple courtyard has a phone number; half of them do not have an email
     they can type correctly on the first go, and a required one costs more
     rows than it gains contactability. */
  email: z.preprocess(
    (value) => {
      const text = String(value ?? "").trim().toLowerCase();
      return text === "" ? undefined : text;
    },
    z.string().email().max(120).optional(),
  ),
  age: z.coerce.number().int().min(AGE_MIN).max(AGE_MAX),
  gender: z.enum(SEVA_GENDERS),
  profession: optionalText(80),
  address: optionalText(160),
  hoursPerWeek: z.coerce.number().int().min(HOURS_MIN).max(HOURS_MAX),
  daysPerWeek: z.coerce.number().int().min(DAYS_MIN).max(DAYS_MAX),
  areas: z.array(z.enum(SEVA_AREAS)).min(1).max(SEVA_AREAS.length),
  availability: z.enum(SEVA_AVAILABILITY),
  note: optionalText(500),
  locale: z.enum(["hi", "en"]).default("hi"),
});

export async function POST(request) {
  const limit = check(clientKey(request, "seva"), {
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  /* One switch to close the intake without a deploy, the same as every other
     form here — the week the coordinators stop taking names. */
  if (!(await getFlag("seva.registrationsOpen", true))) {
    return NextResponse.json({ ok: false, error: "closed" }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  const data = parsed.data;

  try {
    await dbConnect();
    const { userId } = await getOptionalAuth();

    /* One row per phone, updated rather than appended. Somebody who fills the
       form in, is not called for a fortnight and fills it in again should be
       one line on the coordinator's list with their latest answers, not two
       lines to reconcile by hand. Nothing is lost that matters: the earlier
       answers were a superseded version of the same offer. */
    await SevaVolunteer.findOneAndUpdate(
      { phone: data.phone },
      {
        $set: {
          name: data.name,
          email: data.email ?? "",
          age: data.age,
          gender: data.gender,
          profession: data.profession,
          address: data.address,
          hoursPerWeek: data.hoursPerWeek,
          daysPerWeek: data.daysPerWeek,
          areas: data.areas,
          availability: data.availability,
          note: data.note,
          locale: data.locale,
          ...(userId ? { clerkId: userId } : {}),
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("[seva] failed", error);
    return NextResponse.json({ ok: false, error: "generic" }, { status: 500 });
  }
}
