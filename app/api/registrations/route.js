import { NextResponse } from "next/server";
import { z } from "zod";
import { dbConnect } from "@/lib/db/connect";
import { getFlag } from "@/lib/flags";
import { getOptionalAuth } from "@/lib/auth-config";
import Program from "@/models/Program";
import Course from "@/models/Course";
import Registration from "@/models/Registration";
import { sendJoinNotification } from "@/lib/notifications/index.js";

const bodySchema = z.object({
  itemType: z.enum(["program", "course"]),
  /* One id for a program, up to a dozen for the course form, which registers
     a person for everything they ticked. Matched as a hex ObjectId rather than
     any string: the card grid falls back to hard-coded courses when the
     database is empty, and those carry ids like "fallback-gita-mastery" that
     would otherwise reach Mongo as a cast error and come back a 500. */
  itemIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).min(1).max(12),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6).max(20),
  note: z.string().trim().max(500).optional(),
  locale: z.enum(["hi", "en"]).default("hi"),
  /* Optional on the schema, required for a course below: the programs form
     (JoinModal) posts here too and has never asked either question. */
  gender: z.enum(["male", "female", "other"]).optional(),
  maritalStatus: z.enum(["married", "unmarried"]).optional(),
  mayapurCamp: z.enum(["yes", "no"]).optional(),
}).refine(
  (data) =>
    data.itemType !== "course" ||
    (data.gender && data.maritalStatus && data.mayapurCamp),
  { message: "gender, maritalStatus and mayapurCamp are required for a course" }
);

export async function POST(request) {
  const registrationsOpen = await getFlag("registrations.programsOpen", true);
  if (!registrationsOpen) {
    return NextResponse.json(
      { error: "Registrations are currently closed." },
      { status: 403 }
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.issues },
      { status: 400 }
    );
  }
  const data = parsed.data;

  await dbConnect();
  const Model = data.itemType === "course" ? Course : Program;
  const items = await Model.find({ _id: { $in: data.itemIds } }).lean();
  if (items.length === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { userId } = await getOptionalAuth();

  /* One row per item, each with its own confirmation. Kept as separate rows
     rather than a list on one, because every reader downstream — the door,
     the register, the CSV — asks "who is coming to this course?" and a row
     per course is that question already answered. */
  const ids = [];
  for (const item of items) {
    const registration = await Registration.create({
      itemType: data.itemType,
      itemId: item._id,
      itemModel: data.itemType === "course" ? "Course" : "Program",
      itemTitle: item.title,
      clerkId: userId ?? undefined,
      name: data.name,
      email: data.email,
      phone: data.phone,
      gender: data.gender,
      maritalStatus: data.maritalStatus,
      mayapurCamp: data.mayapurCamp,
      note: data.note,
    });
    ids.push(registration._id.toString());

    await sendJoinNotification({
      registrationId: registration._id,
      itemType: data.itemType,
      item,
      name: data.name,
      email: data.email,
      phone: data.phone,
      locale: data.locale,
    });
  }

  return NextResponse.json({ ok: true, ids });
}
