"use client";

import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocale, useTranslations } from "next-intl";
import { LoaderCircle, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizePhone, PHONE_PATTERN } from "@/lib/courses/phone";
import {
  AGE_MAX,
  AGE_MIN,
  SERVE_DAY_KEYS,
  SERVE_DAYS,
  SERVE_TIMES,
  TARGET_MAX,
  TARGET_MIN,
} from "@/lib/marathon/volunteer-fields";
import { registerVolunteer } from "@/app/[locale]/activity/gita-marathon/actions";

/**
 * The volunteer application — six questions, all of them required.
 *
 * These are the six the coordinators' own Google Form asked, in its order, so
 * that the two intakes are one intake: a form that asks something different
 * from the sheet the coordinators already read is a form whose answers have to
 * be reconciled by hand every evening.
 *
 * Clerk has already established *who* this is: the person filling this in is
 * signed in, and their email comes off their account rather than out of this
 * form (see `registerVolunteer`). So nothing here asks for an identity — only
 * for the four things that decide how much stock somebody gets and when they
 * can be sent out, plus the name and number to call them by.
 *
 * It is deliberately short, and every box is answered before it will submit.
 * A twelve-field form on a phone is a form that does not get finished, and the
 * cost of that is a volunteer who does not go out; but a half-answered one
 * costs a coordinator a phone call, which is worse than one more tap.
 *
 * Validation is here and in the action both, because an action is a public
 * endpoint. The messages are keys into `marathon.reg_errors`, so an error
 * reads in the volunteer's own language rather than zod's English.
 */
const schema = z
  .object({
    name: z.string().trim().min(2, "err_name").max(80, "err_name"),
    /* A refine on a string rather than `z.coerce.number()`: coercion turns ""
       into 0, which would fail as "too young" rather than as "unanswered". */
    age: z
      .string()
      .trim()
      .refine(
        (value) =>
          /^\d{1,2}$/.test(value) &&
          Number(value) >= AGE_MIN &&
          Number(value) <= AGE_MAX,
        "err_age",
      ),
    phone: z
      .string()
      .refine((value) => PHONE_PATTERN.test(normalizePhone(value)), "err_phone"),
    serveTime: z.enum(SERVE_TIMES, "err_serve_time"),
    serveTimeOther: z.string().trim().max(60).default(""),
    serveDays: z.enum(SERVE_DAYS, "err_serve_days"),
    gitaTarget: z
      .string()
      .trim()
      .refine(
        (value) =>
          /^\d{1,5}$/.test(value) &&
          Number(value) >= TARGET_MIN &&
          Number(value) <= TARGET_MAX,
        "err_target",
      ),
  })
  /* Picking "Other" without saying which time is not an answer the coordinator
     can roster against, so it is caught here rather than reaching the sheet. */
  .refine(
    (data) => data.serveTime !== "other" || data.serveTimeOther.length > 0,
    { message: "err_serve_other", path: ["serveTimeOther"] },
  );

const ERRORS = [
  "err_name",
  "err_age",
  "err_phone",
  "err_serve_time",
  "err_serve_other",
  "err_serve_days",
  "err_target",
  "err_signed_out",
  "err_closed",
  "err_generic",
];

/** Both selects, so the two choice fields cannot drift apart visually. */
const SELECT =
  "h-11 rounded-lg border border-input bg-transparent px-3 text-base outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 aria-invalid:border-destructive md:text-sm dark:bg-input/30";

export function VolunteerRegisterForm({ email, defaults = null }) {
  const t = useTranslations("marathon");
  const locale = useLocale();

  const [error, setError] = useState(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    /* `defaults` is the volunteer's own row when they are editing it, so the
       same form serves "apply" and "correct what I typed". Everything else
       starts empty rather than remembered on the device: unlike a donation,
       this is filled in once.

       The two choice fields start empty too, which is why both carry a
       placeholder option. A `<select>` defaulted to "Morning" collects
       "Morning" from everybody who did not look at it, and a roster built out
       of answers nobody gave is worse than no roster. */
    defaultValues: {
      name: defaults?.name ?? "",
      age: defaults?.age ? String(defaults.age) : "",
      phone: defaults?.phone ?? "",
      serveTime: defaults?.serveTime ?? "",
      serveTimeOther: defaults?.serveTimeOther ?? "",
      serveDays: defaults?.serveDays ?? "",
      gitaTarget: defaults?.gitaTarget ? String(defaults.gitaTarget) : "",
    },
  });

  /* The "Other" box exists only while "Other" is the answer. Watched rather
     than read on submit because the box has to appear as soon as the choice is
     made — it is the one field on this form that is conditionally required.
     `useWatch` rather than the `watch()` the rest of this codebase would reach
     for: `watch` hands back a function, which the React Compiler refuses to
     memoize through, so it quietly opts the whole form out of compilation. */
  const serveTime = useWatch({ control, name: "serveTime" });

  function onSubmit(values) {
    setError(null);
    startTransition(async () => {
      const result = await registerVolunteer({ ...values, locale });
      if (!result?.ok) {
        setError(ERRORS.includes(result?.error) ? result.error : "err_generic");
        return;
      }
      /* No success state here. The row now exists, the action revalidated the
         page, and the server renders the "waiting to be activated" screen —
         which is a truer answer than any toast this form could show. */
    });
  }

  const fieldError = (name) =>
    errors[name] ? t(`reg_errors.${errors[name].message || "err_generic"}`) : null;

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="mt-7 flex flex-col gap-5"
    >
      <Field id="mv-name" label={t("reg_name")} error={fieldError("name")}>
        <Input
          id="mv-name"
          autoComplete="name"
          aria-invalid={Boolean(errors.name)}
          className="h-11"
          {...register("name")}
        />
      </Field>

      <Field id="mv-age" label={t("reg_age")} error={fieldError("age")}>
        <Input
          id="mv-age"
          inputMode="numeric"
          maxLength={2}
          aria-invalid={Boolean(errors.age)}
          className="h-11 max-w-24 tabular-nums"
          {...register("age")}
        />
      </Field>

      <Field id="mv-phone" label={t("reg_phone")} error={fieldError("phone")}>
        <div className="flex h-11 items-center rounded-lg border border-input bg-transparent focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
          <span className="ps-3 pe-1 text-sm text-muted-foreground">+91</span>
          <input
            id="mv-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            aria-invalid={Boolean(errors.phone)}
            className="h-full min-w-0 flex-1 bg-transparent pe-3 text-base outline-none md:text-sm"
            {...register("phone")}
          />
        </div>
      </Field>

      <Field
        id="mv-serve-time"
        label={t("reg_serve_time")}
        error={fieldError("serveTime")}
      >
        <select
          id="mv-serve-time"
          aria-invalid={Boolean(errors.serveTime)}
          className={SELECT}
          {...register("serveTime")}
        >
          <option value="">{t("reg_choose")}</option>
          {SERVE_TIMES.map((key) => (
            <option key={key} value={key}>
              {t(`reg_serve_${key}`)}
            </option>
          ))}
        </select>
      </Field>

      {serveTime === "other" && (
        <Field
          id="mv-serve-other"
          label={t("reg_serve_other_label")}
          hint={t("reg_serve_other_hint")}
          error={fieldError("serveTimeOther")}
        >
          <Input
            id="mv-serve-other"
            maxLength={60}
            aria-invalid={Boolean(errors.serveTimeOther)}
            className="h-11"
            {...register("serveTimeOther")}
          />
        </Field>
      )}

      <Field
        id="mv-serve-days"
        label={t("reg_serve_days")}
        error={fieldError("serveDays")}
      >
        <select
          id="mv-serve-days"
          aria-invalid={Boolean(errors.serveDays)}
          className={SELECT}
          {...register("serveDays")}
        >
          <option value="">{t("reg_choose")}</option>
          {SERVE_DAYS.map((band) => (
            <option key={band} value={band}>
              {t(`reg_days_${SERVE_DAY_KEYS[band]}`)}
            </option>
          ))}
        </select>
      </Field>

      <Field
        id="mv-target"
        label={t("reg_target")}
        hint={t("reg_target_hint")}
        error={fieldError("gitaTarget")}
      >
        <Input
          id="mv-target"
          inputMode="numeric"
          maxLength={5}
          aria-invalid={Boolean(errors.gitaTarget)}
          className="h-11 max-w-32 tabular-nums"
          {...register("gitaTarget")}
        />
      </Field>

      {email && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("reg_email_note", { email })}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {t(`reg_errors.${error}`)}
        </p>
      )}

      <Button
        type="submit"
        disabled={pending}
        className="mt-1 h-12 gap-2 rounded-full text-base font-semibold shadow-lg shadow-primary/25"
      >
        {pending ? (
          <>
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            {t("reg_submitting")}
          </>
        ) : (
          <>
            <UserPlus className="size-4" aria-hidden="true" />
            {t("reg_submit")}
          </>
        )}
      </Button>
    </form>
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
        <p className="text-[11px] leading-snug text-muted-foreground/80">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
