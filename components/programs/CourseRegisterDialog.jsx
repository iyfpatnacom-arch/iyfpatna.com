"use client";

import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { GraduationCap, LoaderCircle, X } from "lucide-react";
import posthog from "posthog-js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Lotus, ScallopEdge } from "@/components/site/Ornaments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectorChips } from "@/components/ui/selector-chips";
import { ClerkAutofillBridge } from "./ClerkAutofillBridge";

/**
 * Course registration — one form, any number of courses.
 *
 * Why this exists beside `JoinModal`, which already registers somebody for one
 * item: a course is rarely chosen alone. Somebody who wants the Gita course
 * usually wants the self-discovery journey too, and the one-item dialog made
 * that three round trips through the same four fields. So the course grid
 * posts one person and a list of courses, and the register downstream still
 * holds one row per course — the shape the dashboard and the CSV want.
 *
 * Every course here is free, including Discover Yourself, which also has a
 * paid landing page of its own at /courses/discover-yourself. Nothing on this
 * form touches money or the gateway.
 *
 * On a phone it is the screen, not a card on it — the same treatment as the
 * nitya seva form, for the same reason: a centred dialog leaves a strip of
 * dimmed page around it that is a tap target which throws the form away.
 */

const GENDERS = ["male", "female", "other"];
const MARITAL = ["married", "unmarried"];
const MAYAPUR = ["yes", "no"];

const schema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6),
  /* Both start unanswered, so an untouched group fails on submit. The pills
     carry their own error line, which is why no message is set here. */
  gender: z.enum(GENDERS),
  maritalStatus: z.enum(MARITAL),
  mayapurCamp: z.enum(MAYAPUR),
});

export function CourseRegisterDialog({
  open,
  onOpenChange,
  items,
  picked,
  onToggle,
  clerkConfigured,
}) {
  const t = useTranslations("courses");
  /* The four field labels, the submit button and the two toasts are the same
     words the programs form already uses, in both languages. Reaching into
     that namespace keeps one copy of each rather than a second that drifts. */
  const tp = useTranslations("programs");
  const locale = useLocale();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });

  const handleAutofill = useCallback(
    (data) => {
      if (data.name) setValue("name", data.name);
      if (data.email) setValue("email", data.email);
      if (data.phone) setValue("phone", data.phone);
    },
    [setValue]
  );

  async function onSubmit(values) {
    if (picked.length === 0) {
      toast.error(t("form_courses_required"));
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemType: "course",
          itemIds: picked,
          locale,
          ...values,
        }),
      });
      if (!res.ok) throw new Error("failed");
      posthog.capture("course_registration_submitted", { courses: picked.length });
      toast.success(tp("success_title"), { description: tp("success_body") });
      reset();
      onOpenChange(false);
    } catch {
      toast.error(tp("error_body"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Full viewport on a phone, a centred card from `sm:` up. */}
      <DialogContent
        showCloseButton={false}
        className="flex h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 inset-0 top-0 left-0 ring-0 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[92dvh] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:ring-1"
      >
        <div className="relative shrink-0 overflow-hidden border-b border-brand-gold/25 bg-linear-to-br from-brand-gold/25 via-blossom/15 to-brand-purple/15 px-5 pt-5 pb-7 dark:from-brand-gold/15 dark:via-blossom/10 dark:to-brand-purple/15">
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span aria-hidden="true" className="inline-flex">
                <Lotus className="size-6" />
              </span>
              <DialogTitle className="fraunces-display mt-1.5 text-xl leading-tight tracking-tight text-foreground sm:text-2xl">
                {t("form_title")}
              </DialogTitle>
              <DialogDescription className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                {t("form_description")}
              </DialogDescription>
            </div>

            {/* `size-11` over the icon variant's 32px, which is under the 44px
                touch minimum — this ✕ is the way out on a phone. */}
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="relative -mt-1 -mr-1.5 size-11 shrink-0 rounded-full hover:bg-foreground/5"
            >
              <X className="size-4" aria-hidden="true" />
              <span className="sr-only">{t("form_close")}</span>
            </Button>
          </div>

          <ScallopEdge
            patternId="course-form-scallop"
            className="absolute inset-x-0 bottom-0 text-brand-gold/30"
          />
        </div>

        {clerkConfigured && <ClerkAutofillBridge onAutofill={handleAutofill} />}

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          {/* `min-h-0` is what lets this scroll inside the flex column instead
              of pushing the action bar off the bottom of the screen. */}
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pt-5 pb-6">
            {/* Courses as chips: all visible at once, one tap each — no
                menu layered over a phone screen that is already full. */}
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label className="text-muted-foreground">{t("form_courses")}</Label>
                {picked.length > 0 && (
                  <span className="text-xs font-medium text-primary">
                    {t("form_courses_count", { count: picked.length })}
                  </span>
                )}
              </div>
              <SelectorChips
                options={items.map((item) => ({
                  id: item._id,
                  label: item.title?.[locale],
                  hint: item.duration?.[locale],
                }))}
                value={picked}
                onToggle={onToggle}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cr-name" className="text-muted-foreground">
                {tp("form_name")}
              </Label>
              <Input id="cr-name" autoComplete="name" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cr-phone" className="text-muted-foreground">
                {tp("form_phone")}
              </Label>
              <Input id="cr-phone" type="tel" inputMode="tel" autoComplete="tel" {...register("phone")} />
              {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cr-email" className="text-muted-foreground">
                {tp("form_email")}
              </Label>
              <Input id="cr-email" type="email" autoComplete="email" {...register("email")} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <PillGroup
              legend={t("form_gender")}
              options={GENDERS.map((key) => ({ key, label: t(`gender_${key}`) }))}
              register={register("gender")}
              error={errors.gender && t("form_pick_one")}
            />

            <PillGroup
              legend={t("form_marital")}
              options={MARITAL.map((key) => ({ key, label: t(`marital_${key}`) }))}
              register={register("maritalStatus")}
              error={errors.maritalStatus && t("form_pick_one")}
            />

            <PillGroup
              legend={t("form_mayapur")}
              options={MAYAPUR.map((key) => ({ key, label: t(`mayapur_${key}`) }))}
              register={register("mayapurCamp")}
              error={errors.mayapurCamp && t("form_pick_one")}
            />
          </div>

          {/* Pinned to the bottom: on a phone the fields run past one viewport
              and a submit that has to be scrolled to is one that is abandoned. */}
          <div className="shrink-0 border-t border-brand-gold/25 bg-linear-to-t from-brand-gold/12 to-card/80 px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <Button
              type="submit"
              animatedBorder
              disabled={submitting}
              className="h-12 w-full gap-2 rounded-full text-base font-semibold shadow-lg shadow-brand-gold/25"
            >
              {submitting ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  {tp("form_submitting")}
                </>
              ) : (
                <>
                  <GraduationCap className="size-4" aria-hidden="true" />
                  {tp("form_submit")}
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * One question answered by tapping one pill — gender, marital status, Mayapur camp.
 *
 * Radios rather than a `<select>`: two or three options are faster to tap than
 * to open, and the whole answer stays on screen.
 */
function PillGroup({ legend, options, register, error }) {
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-2 text-sm text-muted-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.key}
            className="min-h-11 cursor-pointer rounded-full border border-input bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:border-primary/40 has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input type="radio" value={option.key} className="sr-only" {...register} />
            {option.label}
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
    </fieldset>
  );
}
