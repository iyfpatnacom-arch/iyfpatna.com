/**
 * Checks the Seva Talent Hunt intake's boundary rules.
 *
 * /api/seva is public and unauthenticated — it is reached by scanning a
 * printed poster — so its schema is the only thing standing between a bot and
 * a coordinator's calling list. The cases below are the ones that would
 * otherwise be found in production: a blank number coerced to zero and stored
 * as a real answer, an hours figure nobody could mean, a seva slug the form
 * never offered, and the form and the route disagreeing about which chips
 * exist.
 *
 * Run with `npm run verify:seva`.
 */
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
} from "../lib/seva/fields.js";
import en from "../messages/en.json" with { type: "json" };
import hi from "../messages/hi.json" with { type: "json" };

let failures = 0;

function check(name, actual, expected) {
  const ok = Object.is(actual, expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? "  ok  " : " FAIL "} ${name}${ok ? "" : `\n         expected ${expected}\n         actual   ${actual}`}`,
  );
}

function checkTrue(name, value) {
  check(name, Boolean(value), true);
}

/* The route's schema, rebuilt here from the same module it imports. Importing
   the route itself would drag in mongoose and Clerk for no gain; what is under
   test is the shape of the parse, and it is declared once below exactly as the
   route declares it. If the two drift, the field-list check at the end of this
   file is what catches it. */
const { z } = await import("zod");

const optionalText = (max) =>
  z.preprocess((value) => String(value ?? "").trim(), z.string().max(max));

const bodySchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  email: z.preprocess((value) => {
    const text = String(value ?? "").trim().toLowerCase();
    return text === "" ? undefined : text;
  }, z.string().email().max(120).optional()),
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

const valid = {
  name: "Radha Sharma",
  phone: "9876543210",
  email: "",
  age: "24",
  gender: "female",
  profession: "Final-year B.Tech",
  address: "Kankarbagh",
  hoursPerWeek: "6",
  daysPerWeek: "2",
  areas: ["video_editing", "reel_making"],
  availability: "weekends",
  note: "",
};

const parse = (overrides) => bodySchema.safeParse({ ...valid, ...overrides });

console.log("\nSeva intake — the happy path");
const ok = parse({});
checkTrue("a filled-in form is accepted", ok.success);
check("age arrives as a number", typeof ok.data?.age, "number");
check("hours arrive as a number", typeof ok.data?.hoursPerWeek, "number");
check("a blank email becomes undefined, not an empty string", ok.data?.email, undefined);
check("locale defaults to Hindi", ok.data?.locale, "hi");

console.log("\nSeva intake — blanks are not zeroes");
/* The bug this file exists for: `z.coerce.number()` turns "" into 0, so a
   field left empty would otherwise be stored as a confident "0 hours a week"
   rather than rejected as unanswered. */
for (const field of ["age", "hoursPerWeek", "daysPerWeek"]) {
  checkTrue(`a blank ${field} is rejected`, !parse({ [field]: "" }).success);
}

console.log("\nSeva intake — out of range");
checkTrue("0 hours a week is rejected", !parse({ hoursPerWeek: "0" }).success);
checkTrue("500 hours a week is rejected", !parse({ hoursPerWeek: "500" }).success);
checkTrue("8 days a week is rejected", !parse({ daysPerWeek: "8" }).success);
checkTrue("a 150-year-old is rejected", !parse({ age: "150" }).success);
checkTrue(`${AGE_MIN - 1} years old is rejected`, !parse({ age: String(AGE_MIN - 1) }).success);
checkTrue(`${HOURS_MAX} hours a week is accepted`, parse({ hoursPerWeek: String(HOURS_MAX) }).success);
checkTrue(`${DAYS_MAX} days a week is accepted`, parse({ daysPerWeek: String(DAYS_MAX) }).success);

console.log("\nSeva intake — choices the form never offered");
checkTrue("an unknown seva slug is rejected", !parse({ areas: ["astrology"] }).success);
checkTrue("no seva at all is rejected", !parse({ areas: [] }).success);
checkTrue("an unknown gender is rejected", !parse({ gender: "yes" }).success);
checkTrue("an unknown availability is rejected", !parse({ availability: "sometimes" }).success);
checkTrue("every seva slug at once is accepted", parse({ areas: [...SEVA_AREAS] }).success);

console.log("\nSeva intake — free text is capped");
checkTrue("an 81-character profession is rejected", !parse({ profession: "x".repeat(81) }).success);
checkTrue("a 161-character address is rejected", !parse({ address: "x".repeat(161) }).success);
checkTrue("a 501-character note is rejected", !parse({ note: "x".repeat(501) }).success);
checkTrue("a one-letter name is rejected", !parse({ name: "R" }).success);

console.log("\nSeva intake — every choice has a label in both languages");
/* A chip the route accepts but no message file names renders as a thrown
   next-intl error, which on this page means a blank form in a temple
   courtyard. Both directions are checked: a stale label is dead weight, a
   missing one is a crash. */
for (const [name, messages] of [["en", en], ["hi", hi]]) {
  const seva = messages.seva;
  for (const id of SEVA_AREAS) checkTrue(`${name}: area_${id}`, typeof seva[`area_${id}`] === "string");
  for (const id of SEVA_AVAILABILITY) checkTrue(`${name}: avail_${id}`, typeof seva[`avail_${id}`] === "string");
  for (const id of SEVA_GENDERS) checkTrue(`${name}: gender_${id}`, typeof seva[`gender_${id}`] === "string");

  const stale = Object.keys(seva)
    .filter((key) => key.startsWith("area_"))
    .filter((key) => !SEVA_AREAS.includes(key.slice("area_".length)));
  check(`${name}: no labels for sevas that no longer exist`, stale.join(",") || "none", "none");
}

console.log("\nSeva intake — the route parses the fields the model stores");
/* Read as text rather than imported, because importing either one pulls in
   mongoose and a live connection. Crude, and it is still the check that would
   have caught `area` being renamed to `address` in one file and not the
   other. */
const { readFileSync } = await import("node:fs");
const route = readFileSync(new URL("../app/api/seva/route.js", import.meta.url), "utf8");
const model = readFileSync(new URL("../models/SevaVolunteer.js", import.meta.url), "utf8");
for (const field of [
  "name",
  "phone",
  "email",
  "age",
  "gender",
  "profession",
  "address",
  "hoursPerWeek",
  "daysPerWeek",
  "areas",
  "availability",
  "note",
]) {
  checkTrue(`${field} is parsed by the route`, route.includes(`  ${field}:`));
  checkTrue(`${field} is written to the row`, route.includes(`${field}: data.${field}`) || field === "email");
  checkTrue(`${field} exists on the model`, model.includes(`${field}:`));
}

console.log(
  `\n${failures === 0 ? "All seva checks passed." : `${failures} seva check(s) FAILED.`}\n`,
);
process.exit(failures === 0 ? 0 : 1);
