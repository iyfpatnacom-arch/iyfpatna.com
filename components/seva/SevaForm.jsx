"use client";

import { useState } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocale, useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarClock, HandHeart, PartyPopper, Sparkles, UserRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Lotus, ScallopEdge } from "@/components/site/Ornaments";
import { ProgressButton } from "@/components/motion/ProgressButton";
import { SevaCategoryPicker } from "./SevaCategoryPicker";
import { haptic } from "@/lib/playground/haptics";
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

/* A digit string with bounds, not `z.coerce.number()`: coercion turns "" into
   0, which fails as "too small" rather than as "you have not answered". */
const boundedDigits = (min, max, message) =>
  z
    .string()
    .trim()
    .refine(
      (value) =>
        /^\d{1,3}$/.test(value) && Number(value) >= min && Number(value) <= max,
      message,
    );

/**
 * The seva intake form.
 *
 * Long for a phone form, and every question earns its place: the poster asks
 * people to offer a *talent*, so a coordinator ringing the list needs to know
 * what someone does, how much of the week they have, and which of the
 * twenty-two sevas they can actually take. Validation is mirrored from
 * /api/seva so the browser rejects exactly what the server would, and the
 * messages are keys into `seva.errors` so they read in the volunteer's own
 * language.
 */
const schema = z.object({
  name: z.string().trim().min(2, "err_name").max(80, "err_name"),
  phone: z
    .string()
    .refine((value) => PHONE_PATTERN.test(normalizePhone(value)), "err_phone"),
  age: boundedDigits(AGE_MIN, AGE_MAX, "err_age"),
  email: z
    .string()
    .trim()
    .refine((value) => value === "" || z.string().email().safeParse(value).success, "err_email"),
  gender: z.enum(SEVA_GENDERS, "err_gender"),
  profession: z.string().trim().max(80).default(""),
  address: z.string().trim().max(160).default(""),
  hoursPerWeek: boundedDigits(HOURS_MIN, HOURS_MAX, "err_hours"),
  daysPerWeek: boundedDigits(DAYS_MIN, DAYS_MAX, "err_days"),
  areas: z.array(z.enum(SEVA_AREAS)).min(1, "err_areas"),
  availability: z.enum(SEVA_AVAILABILITY, "err_availability"),
  note: z.string().trim().max(500).default(""),
});

const SELECT =
  "h-11 rounded-lg border border-input bg-transparent px-3 text-base outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive md:text-sm dark:bg-input/30";

export function SevaForm() {
  const t = useTranslations("seva");
  const locale = useLocale();

  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const still = useReducedMotion();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      phone: "",
      age: "",
      email: "",
      gender: "",
      profession: "",
      address: "",
      hoursPerWeek: "",
      daysPerWeek: "",
      areas: [],
      availability: "",
      note: "",
    },
  });

  async function onSubmit(values) {
    setError(null);
    try {
      const response = await fetch("/api/seva", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, locale }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        setError(
          ["closed", "rate_limited", "invalid"].includes(result?.error)
            ? `err_${result.error}`
            : "err_generic",
        );
        return;
      }
      setDone(true);
    } catch {
      setError("err_network");
    }
  }

  const fieldError = (name) =>
    errors[name] ? t(`errors.${errors[name].message || "err_generic"}`) : null;

  /* `useWatch` rather than `watch`, which React Compiler refuses to memoize
     around — the count in the section head re-renders from this one value. */
  const picked = useWatch({ control, name: "areas" });

  if (done) {
    return (
      <motion.div
        role="status"
        initial={still ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="relative mt-7 overflow-hidden rounded-3xl border border-brand-gold/30 bg-linear-to-br from-brand-gold/20 via-blossom/12 to-brand-purple/15 px-6 pt-10 pb-12 text-center dark:from-brand-gold/12 dark:via-blossom/8 dark:to-brand-purple/15"
      >
        <span aria-hidden="true" className="inline-flex">
          <Lotus className="size-10" />
        </span>
        <p className="fraunces-display mt-3 text-2xl leading-tight text-foreground">
          {t("done_title")}
        </p>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {t("done_body")}
        </p>
        <PartyPopper
          className="mx-auto mt-5 size-7 text-brand-gold-deep dark:text-brand-gold-light"
          aria-hidden="true"
        />
        <ScallopEdge
          patternId="seva-done-scallop"
          className="absolute inset-x-0 bottom-0 text-brand-gold/30"
        />
      </motion.div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-7 flex flex-col gap-5">
      {/* ------------------------------------------------------------ you */}
      <Section
        Icon={UserRound}
        title={t("sec_you")}
        tone="from-brand-purple/18 to-brand-purple/5 text-brand-purple dark:text-indigo-300"
      >
        <Field id="sv-name" label={t("f_name")} error={fieldError("name")}>
          <Input
            id="sv-name"
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            className="h-11"
            {...register("name")}
          />
        </Field>

        <Field id="sv-phone" label={t("f_phone")} error={fieldError("phone")}>
          <div className="flex h-11 items-center rounded-lg border border-input bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
            <span className="ps-3 pe-1 text-sm text-muted-foreground">+91</span>
            <input
              id="sv-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              aria-invalid={Boolean(errors.phone)}
              className="h-full min-w-0 flex-1 bg-transparent pe-3 text-base outline-none md:text-sm"
              {...register("phone")}
            />
          </div>
        </Field>

        <div className="grid grid-cols-[6rem_1fr] gap-4">
          <Field id="sv-age" label={t("f_age")} error={fieldError("age")}>
            <Input
              id="sv-age"
              inputMode="numeric"
              maxLength={2}
              aria-invalid={Boolean(errors.age)}
              className="h-11 tabular-nums"
              {...register("age")}
            />
          </Field>

          {/* Pills rather than a select, the same as the course form: three
              options are faster to tap than to open, and the whole answer
              stays on screen. */}
          <PillGroup
            legend={t("f_gender")}
            options={SEVA_GENDERS.map((key) => ({ key, label: t(`gender_${key}`) }))}
            register={register("gender")}
            error={fieldError("gender")}
          />
        </div>

        <Field
          id="sv-profession"
          label={t("f_profession")}
          hint={t("f_profession_hint")}
          error={fieldError("profession")}
        >
          <Input
            id="sv-profession"
            maxLength={80}
            className="h-11"
            {...register("profession")}
          />
        </Field>

        <Field
          id="sv-address"
          label={t("f_address")}
          hint={t("f_address_hint")}
          error={fieldError("address")}
        >
          <Input
            id="sv-address"
            maxLength={160}
            autoComplete="street-address"
            className="h-11"
            {...register("address")}
          />
        </Field>

        <Field
          id="sv-email"
          label={t("f_email")}
          hint={t("f_email_hint")}
          error={fieldError("email")}
        >
          <Input
            id="sv-email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            className="h-11"
            {...register("email")}
          />
        </Field>
      </Section>

      {/* --------------------------------------------------------- talent */}
      <Section
        Icon={Sparkles}
        title={t("sec_talent")}
        tone="from-blossom/25 to-blossom/5 text-blossom-deep dark:text-pink-300"
        badge={
          picked.length > 0 ? t("areas_count", { count: picked.length }) : null
        }
      >
        <p className="-mt-1 text-sm text-muted-foreground">{t("f_areas")}</p>

        <Controller
          control={control}
          name="areas"
          render={({ field }) => (
            <SevaCategoryPicker
              options={SEVA_AREAS.map((id) => ({ id, label: t(`area_${id}`) }))}
              value={field.value}
              describedBy={errors.areas ? "sv-areas-error" : undefined}
              onToggle={(id) =>
                field.onChange(
                  field.value.includes(id)
                    ? field.value.filter((item) => item !== id)
                    : [...field.value, id],
                )
              }
            />
          )}
        />
        {fieldError("areas") && (
          <p id="sv-areas-error" className="text-xs text-destructive">
            {fieldError("areas")}
          </p>
        )}
      </Section>

      {/* ----------------------------------------------------------- time */}
      <Section
        Icon={CalendarClock}
        title={t("sec_time")}
        tone="from-brand-gold/25 to-brand-gold/5 text-brand-gold-deep dark:text-brand-gold-light"
      >
        {/* Side by side: two small numbers that answer one question between
            them, and stacking them pushes the next field off the screen. */}
        <div className="grid grid-cols-2 gap-4">
          <Field id="sv-days" label={t("f_days")} error={fieldError("daysPerWeek")}>
            <select
              id="sv-days"
              aria-invalid={Boolean(errors.daysPerWeek)}
              className={SELECT}
              {...register("daysPerWeek", { onChange: () => haptic("bead") })}
            >
              <option value="">{t("f_choose")}</option>
              {Array.from({ length: DAYS_MAX - DAYS_MIN + 1 }, (_, index) => DAYS_MIN + index).map(
                (count) => (
                  <option key={count} value={String(count)}>
                    {t("days_count", { count })}
                  </option>
                ),
              )}
            </select>
          </Field>

          <Field id="sv-hours" label={t("f_hours")} error={fieldError("hoursPerWeek")}>
            <Input
              id="sv-hours"
              inputMode="numeric"
              maxLength={2}
              aria-invalid={Boolean(errors.hoursPerWeek)}
              className="h-11 tabular-nums"
              {...register("hoursPerWeek")}
            />
          </Field>
        </div>

        <PillGroup
          legend={t("f_availability")}
          options={SEVA_AVAILABILITY.map((key) => ({ key, label: t(`avail_${key}`) }))}
          register={register("availability")}
          error={fieldError("availability")}
        />

        <Field id="sv-note" label={t("f_note")} hint={t("f_note_hint")}>
          <Textarea id="sv-note" rows={3} maxLength={500} {...register("note")} />
        </Field>
      </Section>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {t(`errors.${error}`)}
        </p>
      )}

      {/* Controlled: react-hook-form owns `isSubmitting`, and the button has
          to stay a real submit so Enter in the last field still sends. */}
      <ProgressButton
        type="submit"
        animatedBorder
        stage={isSubmitting ? "busy" : "idle"}
        busyLabel={t("submitting")}
        className="mt-1 h-12 rounded-full text-base font-semibold shadow-lg shadow-brand-gold/25"
      >
        <HandHeart className="size-4" aria-hidden="true" />
        {t("submit")}
      </ProgressButton>
    </form>
  );
}

/**
 * One band of the form, with a coloured head.
 *
 * The form asks fourteen questions, which on a phone is a long grey scroll
 * unless it is broken into things a volunteer can recognise — who you are,
 * what you can do, when you are free. The head carries the colour; the fields
 * underneath stay plain, because a field that competes with its own heading is
 * harder to fill in, not easier.
 */
function Section({ Icon, title, tone, badge, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <header
        className={`flex items-center gap-2.5 border-b border-border/70 bg-linear-to-r px-4 py-3 ${tone}`}
      >
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <h2 className="flex-1 text-sm font-semibold tracking-tight">{title}</h2>
        {badge && (
          <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] font-semibold tabular-nums">
            {badge}
          </span>
        )}
      </header>
      <div className="flex flex-col gap-5 p-4">{children}</div>
    </section>
  );
}

/**
 * One question answered by tapping one pill, with a haptic detent per tap.
 *
 * The same control as the course form's, so the two intakes feel like one
 * site. Radios under the hood: the group is one answer, and a screen reader
 * should hear it that way.
 */
function PillGroup({ legend, options, register, error }) {
  return (
    <fieldset className="flex min-w-0 flex-col">
      <legend className="mb-2 text-sm text-muted-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.key}
            className="min-h-11 cursor-pointer rounded-full border border-input bg-background px-4 py-2.5 text-sm font-medium transition-colors hover:border-primary/40 has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              value={option.key}
              className="sr-only"
              {...register}
              onChange={(event) => {
                haptic("bead");
                register.onChange(event);
              }}
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
    </fieldset>
  );
}

function Field({ id, label, hint, error, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-muted-foreground">
        {label}
      </Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-[11px] leading-snug text-muted-foreground/80">{hint}</p>
      ) : null}
    </div>
  );
}
