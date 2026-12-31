import mongoose from "mongoose";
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

/**
 * One person offering seva — the open intake behind the printed QR code.
 *
 * Deliberately not `MarathonVolunteer`, which is keyed on `clerkId` and
 * carries a book trolley: this is somebody who scanned a poster in the temple
 * and has no account, and asking them to sign up before they can offer to help
 * is how you collect no names at all. Phone is the identity here.
 *
 * Also not `Registration`, which points at a Program or Course row. There is
 * no item to register for — the whole point is "I'll help with something",
 * and the coordinator decides with what.
 *
 * No status workflow yet, on purpose. Until somebody is actually working this
 * list, `pending/contacted` columns are two fields nobody reads; the row's
 * `createdAt` is the queue. Add them when a coordinator asks for them.
 */
const SevaVolunteerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    /** Ten digits, no +91 — normalised before storing, as everywhere here. */
    phone: { type: String, required: true, trim: true, maxlength: 10, index: true },
    email: { type: String, default: "", trim: true, lowercase: true, maxlength: 120 },
    age: { type: Number, default: null, min: AGE_MIN, max: AGE_MAX },
    /* Where they live. Free text rather than a list of localities: the list
       would be wrong for whoever lives in the one it missed, and a coordinator
       reads this with their eyes, not a filter. Named `address`, not `area`,
       so it cannot be misread as a singular of `areas` below. */
    address: { type: String, default: "", trim: true, maxlength: 160 },
    gender: { type: String, enum: [...SEVA_GENDERS, ""], default: "" },
    /* Free text, not a three-way enum. This is a talent hunt: "final-year
       B.Tech", "wedding photographer" and "retired bank clerk" are the answers
       that tell a coordinator where to place somebody, and no list of
       categories would have held them. */
    profession: { type: String, default: "", trim: true, maxlength: 80 },
    /** Per week, both. See the caps in lib/seva/fields.js. */
    hoursPerWeek: { type: Number, default: null, min: HOURS_MIN, max: HOURS_MAX },
    daysPerWeek: { type: Number, default: null, min: DAYS_MIN, max: DAYS_MAX },
    /** What they offered. "any" is its own chip and the commonest answer. */
    areas: { type: [{ type: String, enum: SEVA_AREAS }], default: [] },
    availability: { type: String, enum: [...SEVA_AVAILABILITY, ""], default: "" },
    note: { type: String, default: "", trim: true, maxlength: 500 },
    /** Set when a signed-in member fills it in; most will not be. */
    clerkId: { type: String, default: "" },
    locale: { type: String, enum: ["hi", "en"], default: "hi" },
  },
  { timestamps: true },
);

/** The coordinator's list is "everyone, newest first". */
SevaVolunteerSchema.index({ createdAt: -1 });

export default mongoose.models.SevaVolunteer ||
  mongoose.model("SevaVolunteer", SevaVolunteerSchema);
