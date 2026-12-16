"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  CalendarClock,
  HandHeart,
  LoaderCircle,
  Lock,
  Repeat,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SevaMandala } from "@/components/donate/NityaOrnaments";
import { Lotus, ScallopEdge } from "@/components/site/Ornaments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { normalizePhone, PHONE_PATTERN } from "@/lib/courses/phone";
import { hasPincode } from "@/lib/donations/address";
import {
  MAX_PLEDGE,
  MIN_PLEDGE,
  NITYA_TIERS,
  defaultTier,
  isExactPerDay,
  isValidPledge,
  monthlyForPerDay,
  perDayFor,
  tierFor,
} from "@/lib/donations/nitya";
import { META_CURRENCY, trackMeta } from "@/lib/analytics/meta";
import { startSubscription } from "@/lib/payments/subscribe";
import posthog from "posthog-js";

/**
 * Pledging, end to end, on this site.
 *
 * The sibling of `DonateProvider` and deliberately not a mode of it. The two
 * forms look alike and ask for the same six things, which made merging them
 * tempting; what stopped it is that they are asking for different *consents*.
 * A donation form asks somebody to give a sum. This one asks somebody to let a
 * temple instruct their bank every month for up to ten years, which is a
 * decision that needs its own copy, its own confirmation, its own cancel
 * promise above the button, and — the part that would have poisoned a shared
 * component — its own refusal to proceed when no gateway is configured, since
 * a mandate cannot be simulated the way a payment can.
 *
 * One provider owns one dialog, so the page can scatter as many pledge
 * triggers through its server-rendered sections as it likes.
 */

const NityaContext = createContext(null);

/* Shared with the donation dialog and the course checkout, on purpose: a donor
   who has given before has already typed their address into this browser, and
   the address an 80G receipt needs is the most tedious thing on the page. */
const PROFILE_KEY = "iyf:checkout-profile";
const PROFILE_FIELDS = ["name", "phone", "email"];
const DONOR_KEY = "iyf:donor-profile";
const DONOR_FIELDS = ["address", "pan"];

/**
 * `/donate/nitya-seva?pledge=51` — the printed QR code's entry point.
 *
 * Written in rupees *a day*, because that is the number on the poster and the
 * number the donor is deciding with. Thirty of them is the monthly charge, and
 * `isValidPledge` still decides whether it is allowed — a mistyped or stale
 * poster opens an ordinary pledge form rather than an error.
 *
 * `pledge=1` with no figure means "open the form on the recommended tier",
 * which is what a code printed without an amount should do.
 */
const PLEDGE_PARAM = "pledge";

const KNOWN_ERRORS = [
  "rate_limited",
  "invalid",
  "closed",
  "payment_unavailable",
  "not_simulated",
  "network",
  "generic",
];

/* Messages are keys into `donate.nitya.form.field_errors`, so a validation
   error reads in the visitor's language rather than zod's English. */
const schema = z.object({
  name: z.string().trim().min(2, "name"),
  phone: z.string().refine((v) => PHONE_PATTERN.test(normalizePhone(v)), "phone"),
  email: z.string().trim().email("email"),
  address: z
    .string()
    .trim()
    .min(10, "address")
    .max(300, "address")
    .refine(hasPincode, "address_pincode"),
  pan: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[A-Za-z]{5}\d{4}[A-Za-z]$/.test(v), "pan"),
});

export function useNitya() {
  const value = useContext(NityaContext);
  if (!value) throw new Error("useNitya must be used inside <NityaProvider>");
  return value;
}

/**
 * @param {boolean} [testTier]
 *   `donations.nitya_test_tier`, read from the database by the page and passed
 *   down. It is the client half of the ₹1 rung and it is deliberately not
 *   trusted: this only decides whether the dialog will let a ₹1 session
 *   through its own validation, while the create route reads the same flag
 *   itself and refuses ₹1 whatever the browser sends. Someone who flips this
 *   in React DevTools gets a form that submits and a 400 back.
 */
export function NityaProvider({ open: openable = true, testTier = false, children }) {
  /* One session per press of a pledge button — the amount it asked for, plus
     an id that only counts up. The dialog is keyed on that id, so every open
     mounts a fresh form whose starting amount is initial state rather than
     something an effect has to resynchronise. Same reasoning as
     `DonateProvider`; see the long note there. */
  const [session, setSession] = useState(null);
  const [open, setOpen] = useState(false);

  /* The top of the pledge funnel, reported once per visit. This provider is
     mounted only by /donate/nitya-seva, so it is the one client component
     that means "somebody is reading the pledge tiers" — and it keeps the page
     itself a server component. */
  useEffect(() => {
    trackMeta("ViewContent", {
      content_type: "product_group",
      content_name: "nitya-seva",
      content_category: "seva",
    });
  }, []);

  const openPledge = useCallback(
    (next = {}) => {
      if (!openable) return;
      setSession((previous) => ({
        id: (previous?.id ?? 0) + 1,
        amount: Number(next.amount) || null,
        /* `&& testTier` so a test session cannot be opened at all while the
           flag is off — the ₹1 card is not rendered then either, but this is
           the cheaper of the two places to be sure of it. */
        test: Boolean(next.test) && testTier,
      }));
      setOpen(true);
    },
    [openable, testTier],
  );

  /*
   * Read from `window.location` in an effect rather than with
   * `useSearchParams`, which would be the obvious hook and is the wrong one:
   * this provider wraps the whole page, so reading search params in it would
   * drop the page out of the prerender and leave a blank screen until React
   * had hydrated. The form cannot open before hydration anyway.
   *
   * The parameter is stripped once used, so Back and Reload behave.
   */
  useEffect(() => {
    if (!openable) return;

    const params = new URLSearchParams(window.location.search);
    const asked = params.get(PLEDGE_PARAM);
    if (!asked) return;

    const perDay = Number(asked);
    const monthly = perDay > 1 ? monthlyForPerDay(perDay) : null;

    params.delete(PLEDGE_PARAM);
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      window.location.pathname + (query ? `?${query}` : "") + window.location.hash,
    );

    /* Deferred by a tick rather than opened in the effect body: opening is a
       state change and belongs after this render, not inside it. */
    const timer = setTimeout(
      () => openPledge({ amount: isValidPledge(monthly) ? monthly : undefined }),
      0,
    );
    return () => clearTimeout(timer);
  }, [openable, openPledge]);

  const value = useMemo(
    () => ({ openPledge, enabled: openable, testTier }),
    [openPledge, openable, testTier],
  );

  return (
    <NityaContext.Provider value={value}>
      {children}
      {session && (
        <PledgeDialog
          key={session.id}
          session={session}
          open={open}
          onClose={() => setOpen(false)}
        />
      )}
    </NityaContext.Provider>
  );
}

/**
 * A "pledge this much" button anywhere on the page.
 *
 * `test` marks the press as coming from the ₹1 test card, which is the only
 * thing that lets an amount below `MIN_PLEDGE` survive the dialog.
 */
export function PledgeButton({
  amount,
  test = false,
  className,
  variant,
  size = "lg",
  children,
  ...rest
}) {
  const { openPledge, enabled } = useNitya();

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      disabled={!enabled}
      onClick={() => openPledge({ amount, test })}
      className={cn("rounded-full", className)}
      {...rest}
    >
      {children}
    </Button>
  );
}

/* --------------------------------------------------------------- the form */

function PledgeDialog({ session, open, onClose }) {
  const t = useTranslations("donate.nitya.form");
  const tTier = useTranslations("donate.nitya.tiers");
  const locale = useLocale();
  const format = useFormatter();

  // form → submitting (saving the pledge) → redirecting (off to authorise)
  const [stage, setStage] = useState("form");
  const [error, setError] = useState(null);
  /* Whether the "leave this form?" panel is up. See `requestClose`. */
  const [exitAsk, setExitAsk] = useState(false);

  /* A test session is fixed at ₹1 and cannot be changed from inside the
     dialog: no chips, no custom box, no summary. There is nothing to decide
     — the amount is the point of it — and every control that normally lives
     here would only be a way to accidentally turn a ₹1 check into a ₹1,530
     standing order on the temple's live account. */
  const isTest = Boolean(session.test);

  const opening = isValidPledge(session.amount, { test: isTest })
    ? session.amount
    : defaultTier().amount;
  const openingIsTier = Boolean(tierFor(opening));

  const [amount, setAmount] = useState(opening);
  /* The custom box is only shown once asked for, so the tiers stay the fast
     path and a phone keyboard does not open for nothing — unless the button
     that opened this dialog named an amount no tier offers. */
  const [customOpen, setCustomOpen] = useState(!openingIsTier);
  const [custom, setCustom] = useState(openingIsTier ? "" : String(opening));

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", phone: "", email: "", address: "", pan: "" },
  });

  /* The one-time details, remembered on this device. Only fills what is still
     empty, so it never overwrites what the visitor has typed. */
  useEffect(() => {
    const restore = (key, fields) => {
      try {
        const saved = JSON.parse(localStorage.getItem(key) || "null");
        if (!saved) return;
        for (const field of fields) {
          if (saved[field] && !getValues(field)) setValue(field, String(saved[field]));
        }
      } catch {
        /* Storage blocked — the form simply starts empty. */
      }
    };
    restore(PROFILE_KEY, PROFILE_FIELDS);
    restore(DONOR_KEY, DONOR_FIELDS);
  }, [getValues, setValue]);

  /* Pressing Back on Razorpay's mandate screen restores this page from the
     bfcache with the spinner still running. Put the form back. */
  useEffect(() => {
    const onShow = (event) => {
      if (event.persisted) setStage("form");
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  /*
   * Closing this form is deliberate or it does not happen.
   *
   * `disablePointerDismissal` below takes away the backdrop tap, and this
   * takes away every other accidental route: Escape, a focus that wandered
   * out, and the Android back gesture, which arrives here as `close-watcher`.
   * The only reason allowed through is `close-press` — the ✕ in the header, or
   * the Leave button in the confirmation.
   *
   * This is not a dark pattern and the line is worth naming. The way out is
   * always one visible control away and it is never disguised, never moved,
   * never a double negative. What is gone is the class of dismissal nobody
   * meant: the mis-tap on the dimmed area beside a full-screen form, which on
   * a phone is most of the screen, and which until now threw away a half-typed
   * address with no warning and no way back.
   */
  function handleOpenChange(next, details) {
    if (next) return;
    // Never dismissable while the browser is leaving to authorise.
    if (stage !== "form") return;
    if (details?.reason && details.reason !== "close-press") return;
    onClose();
  }

  /*
   * The ✕ asks first, but only when there is something to lose.
   *
   * An empty form closes on the first press: making somebody confirm that they
   * want to leave a screen they have not touched is the chore version of this
   * pattern and it teaches people to dismiss confirmations without reading
   * them. Once a single field has been filled, the press opens the panel
   * below instead, where Leave is still one tap away.
   */
  function requestClose() {
    if (stage !== "form") return;
    /* `isDirty` is react-hook-form's, so it covers the five typed fields and
       not the amount — changing the amount alone is not work worth guarding.
       It also stays false for details restored from `localStorage`, which is
       right: nothing is lost by closing a form that filled itself in, because
       the next one will fill itself in again. */
    if (isDirty) {
      setExitAsk(true);
      return;
    }
    onClose();
  }

  function remember(values) {
    try {
      localStorage.setItem(
        PROFILE_KEY,
        JSON.stringify({
          ...JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}"),
          ...Object.fromEntries(PROFILE_FIELDS.map((f) => [f, values[f] ?? ""])),
        }),
      );
      localStorage.setItem(
        DONOR_KEY,
        JSON.stringify(Object.fromEntries(DONOR_FIELDS.map((f) => [f, values[f] ?? ""]))),
      );
    } catch {
      /* Nothing to do — next time they type it again. */
    }
  }

  async function onSubmit(values) {
    if (!isValidPledge(amount, { test: isTest })) {
      setError("amount");
      return;
    }

    setError(null);
    setStage("submitting");

    let response;
    let result;
    try {
      response = await fetch("/api/donations/nitya/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          phone: normalizePhone(values.phone),
          pan: values.pan?.toUpperCase() || undefined,
          amount,
          locale,
        }),
      });
      result = await response.json().catch(() => null);
    } catch {
      setStage("form");
      setError("network");
      return;
    }

    if (!response.ok || !result?.ok) {
      setStage("form");
      setError(KNOWN_ERRORS.includes(result?.error) ? result.error : "generic");
      return;
    }

    remember(values);
    setStage("redirecting");

    posthog.capture("nitya_pledge_initiated", {
      order_id: result.orderId,
      amount_monthly: amount,
      amount_per_day: perDayFor(amount),
      currency: META_CURRENCY,
    });

    /*
     * The middle of the funnel. Reported with the *monthly* figure as the
     * value, not the ten-year total: a mandate's worth is unknowable on the
     * day it is signed, and a conversion valued at ₹39,600 would teach the ad
     * platform to bid as though every pledge ran its full term.
     */
    trackMeta(
      "InitiateCheckout",
      {
        value: amount,
        currency: META_CURRENCY,
        content_type: "product",
        content_ids: ["nitya-seva"],
        content_name: "nitya-seva",
        content_category: "seva",
        num_items: 1,
        order_id: result.orderId,
      },
      { eventId: result.orderId },
    );

    const outcome = await startSubscription({
      checkout: result.checkout,
      statusUrl: result.statusUrl,
    });

    if (!outcome.ok) {
      setStage("form");
      /* Closing the mandate screen is a choice, not an error; the pledge stays
         saved and its own page can finish setting it up. */
      if (!outcome.cancelled) {
        setError(KNOWN_ERRORS.includes(outcome.error) ? outcome.error : "generic");
      }
    }
  }

  const fieldError = (name) =>
    errors[name] ? t(`field_errors.${errors[name].message || name}`) : null;

  const perDay = perDayFor(amount);
  const monthlyLabel = `₹${format.number(amount || 0)}`;
  const perDayLabel = `₹${format.number(perDay)}`;

  /*
   * The three mandate terms, with the amount filled in.
   *
   * They are a list in the message file, and next-intl's `t()` does not
   * interpolate inside array entries — `t.raw` hands back the strings exactly
   * as written, placeholders and all. Nobody noticed because the first term is
   * the only one with a placeholder, and it was quietly showing a donor the
   * literal text "₹{amount} is collected from you once a month" at the exact
   * moment they were deciding whether to authorise it.
   *
   * Substituted here rather than by splitting the list into three numbered
   * keys, which would be three more things for a translator to keep in step
   * and would still need the same substitution. `??` guards the shape: a
   * message file that lost the array should drop the list, not throw away the
   * whole form.
   */
  const mandatePoints = (t.raw("mandate_points") ?? []).map((point) =>
    String(point).replaceAll("{amount}", monthlyLabel),
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange} disablePointerDismissal>
      {/*
        Mobile-first, and on a phone this is not a dialog at all — it is the
        screen. `inset-0 h-dvh` with no radius and no inset, then `sm:` puts the
        floating card back for anyone on a laptop.

        Why: on a 390px screen the old centred card left a strip of dimmed page
        down both sides and along the top, and that strip was a tap target that
        deleted the form. A standing order asks for more typing than anything
        else on this site — name, phone, email, a full postal address — so it is
        also the form with the most to lose. Taking the whole viewport removes
        the mis-tap and the 40px of wasted width at the same time, and a form
        that fills the screen reads as a thing being done rather than a thing
        interrupting the page.

        `showCloseButton={false}` because the default ✕ floats over the content
        at `top-2 right-2`; this one belongs in the header band, where it is on
        the gold rather than over a field, and where it can ask before closing.
      */}
      <DialogContent
        showCloseButton={false}
        className="flex h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 inset-0 top-0 left-0 ring-0 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[92dvh] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:ring-1"
      >
        {/* ------------------------------------------------- the header band */}
        {/*
          The one piece of the form that is purely devotional, and it is at the
          top because that is the part a donor sees while deciding whether to
          start typing. Gold through rose to purple is the poster's own
          sequence; the mandala behind it turns once every four minutes, the
          scalloped lip along the bottom is the valance the temple hangs over a
          doorway, and the lotus sits where a form would normally put nothing.

          All of it is `aria-hidden` and all of it holds still under
          `prefers-reduced-motion`.
        */}
        <div className="relative shrink-0 overflow-hidden border-b border-brand-gold/25 bg-linear-to-br from-brand-gold/25 via-blossom/15 to-brand-purple/15 px-5 pt-5 pb-7 dark:from-brand-gold/15 dark:via-blossom/10 dark:to-brand-purple/15">
          <SevaMandala className="animate-turn-slow absolute -top-16 -right-12 w-56 text-brand-gold/20" />

          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span aria-hidden="true" className="inline-flex">
                <Lotus className="size-6" />
              </span>
              <DialogTitle className="fraunces-display mt-1.5 text-xl leading-tight tracking-tight text-foreground sm:text-2xl">
                {t("title")}
              </DialogTitle>
              <DialogDescription className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                {t("description")}
              </DialogDescription>
            </div>

            {/* Not `DialogPrimitive.Close`, on purpose: that closes the
                dialog unconditionally, and this button's whole job is to ask
                first. It calls `requestClose`, which either closes through
                `onClose` or opens the confirmation panel — so every close this
                form performs is one it decided to perform.

                `max-sm:hidden` takes it off phones entirely. On a 390px
                screen the ✕ sits under the thumb that is reaching for the
                address field, and this is a form the temple would rather not
                lose halfway through — on a laptop, where the pointer is
                precise and the dialog is a card on a page, it stays.

                A phone is not left without a way out: "Not now", at the very
                end of the form past the submit button, does the same thing.
                Reaching it takes a deliberate scroll to the bottom, which is
                the difference between an exit and an accident.

                `size-11` overrides the icon variant's 32px, which is under the
                44px minimum for a touch target — it still matters on a small
                laptop with a touchscreen. */}
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={requestClose}
              disabled={stage !== "form"}
              className="relative -mt-1 -mr-1.5 size-11 shrink-0 rounded-full hover:bg-foreground/5 max-sm:hidden"
            >
              <X className="size-4" aria-hidden="true" />
              <span className="sr-only">{t("close")}</span>
            </Button>
          </div>

          <ScallopEdge
            patternId="nitya-form-scallop"
            className="absolute inset-x-0 bottom-0 text-brand-gold/30"
          />
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          {/* The scrolling middle. `min-h-0` is what lets it scroll inside a
              flex column instead of pushing the action bar off the bottom of
              the screen, and the bottom padding is the height of that bar, so
              a field focused at the end of the form is never hidden behind
              it. */}
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pt-5 pb-6">
            {/* ---------------------------------------------------- the amount */}
            {isTest ? (
              /* English only, and on purpose: this row exists for whoever is
                 testing the payment path, never for a donor, and a translation of
                 it in both message files would be two more strings to keep in step
                 for a screen the public cannot reach. */
              <div className="rounded-xl border border-dashed border-amber-500/60 bg-amber-500/10 p-3.5">
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  Test pledge — ₹1 per month
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  A real mandate on the live Razorpay account, charging ₹1 a month
                  until cancelled. Use the cancel link on the pledge page when the
                  test is done.
                </p>
              </div>
            ) : (
            <div className="flex flex-col gap-2.5">
              <Label className="text-muted-foreground">{t("amount")}</Label>

              <div role="group" className="flex flex-wrap gap-2">
                {NITYA_TIERS.map((tier) => {
                  const selected = !customOpen && tier.amount === amount;
                  return (
                    <button
                      key={tier.key}
                      type="button"
                      aria-pressed={selected}
                      disabled={stage !== "form"}
                      onClick={() => {
                        setAmount(tier.amount);
                        setCustomOpen(false);
                        setCustom("");
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-[13px] font-medium tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                        selected
                          /* A filled chip rather than a tinted one, and gold rather than
                             flat primary: these carry the only decision in the form, so
                             they are the only controls that get the gradient. */
                          ? "border-brand-gold-deep bg-linear-to-br from-brand-gold to-brand-gold-deep text-white shadow-sm shadow-brand-gold/30"
                          : "border-brand-gold/30 bg-brand-gold/5 text-foreground/70 hover:border-brand-gold/60 hover:bg-brand-gold/10 hover:text-foreground",
                      )}
                    >
                      {t("chip_per_day", { amount: tier.perDay })}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={customOpen}
                  disabled={stage !== "form"}
                  onClick={() => setCustomOpen(true)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    customOpen
                      ? "border-brand-gold-deep bg-linear-to-br from-brand-gold to-brand-gold-deep text-white shadow-sm shadow-brand-gold/30"
                      : "border-brand-gold/30 bg-brand-gold/5 text-foreground/70 hover:border-brand-gold/60 hover:bg-brand-gold/10 hover:text-foreground",
                  )}
                >
                  {t("amount_other")}
                </button>
              </div>

              {customOpen && (
                <>
                  {/* The custom box takes the *monthly* figure, not the daily one.
                      The chips are in rupees a day because that is how the
                      decision is framed; the moment somebody types their own
                      number they are thinking in what leaves their account, and a
                      box that silently multiplied by thirty would be the one
                      place on this page the arithmetic happened behind their
                      back. The per-day equivalent is echoed under it instead. */}
                  <div className="flex h-11 items-center rounded-lg border border-input bg-transparent focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
                    <span className="ps-3 pe-1 text-sm text-muted-foreground">₹</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={t("amount_other_label")}
                      value={custom}
                      disabled={stage !== "form"}
                      onChange={(event) => {
                        const digits = event.target.value.replace(/\D/g, "").slice(0, 6);
                        setCustom(digits);
                        setAmount(Number(digits) || 0);
                        if (error === "amount") setError(null);
                      }}
                      className="h-full min-w-0 flex-1 bg-transparent pe-3 text-base tabular-nums outline-none md:text-sm"
                    />
                    <span className="pe-3 text-xs text-muted-foreground">
                      {t("per_month")}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-muted-foreground/80">
                    {t("amount_hint", { min: MIN_PLEDGE, max: MAX_PLEDGE })}
                  </p>
                </>
              )}

              {/* The running total, always visible. Two figures, not three:
                  what the seva costs a day, and what the bank will actually
                  take. The yearly total was here as well, on the reasoning that
                  a donor shown only one figure works out the others badly — but
                  it is the largest number in the form and reads as the price, so
                  it cost more pledges at this step than it ever clarified. What
                  a donor is actually committing to is in the terms below, which
                  say the charge recurs monthly until they stop it. */}
              {isValidPledge(amount) && (
                <dl className="mt-1 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border text-center">
                  <Figure
                    label={t("summary_per_day")}
                    value={isExactPerDay(amount) ? perDayLabel : t("about", { amount: perDayLabel })}
                  />
                  <Figure label={t("summary_per_month")} value={monthlyLabel} emphasis />
                </dl>
              )}
            </div>
            )}

            {/* ----------------------------------------------------- the donor */}
            <Field id="nitya-name" label={t("name")} error={fieldError("name")}>
              <Input
                id="nitya-name"
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                className="h-11"
                {...register("name")}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="nitya-phone" label={t("phone")} error={fieldError("phone")}>
                <div className="flex h-11 items-center rounded-lg border border-input bg-transparent focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
                  <span className="ps-3 pe-1 text-sm text-muted-foreground">+91</span>
                  <input
                    id="nitya-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    aria-invalid={Boolean(errors.phone)}
                    className="h-full min-w-0 flex-1 bg-transparent pe-3 text-base outline-none md:text-sm"
                    {...register("phone")}
                  />
                </div>
              </Field>

              <Field id="nitya-email" label={t("email")} error={fieldError("email")}>
                <Input
                  id="nitya-email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email)}
                  className="h-11"
                  {...register("email")}
                />
              </Field>
            </div>

            {/* One box for the whole address, PIN and all — the same single field
                the donation form uses, and asked for once here instead of on every
                one of the twelve receipts a year this pledge will produce. */}
            <Field
              id="nitya-address"
              label={t("address")}
              hint={t("address_hint")}
              error={fieldError("address")}
            >
              <Textarea
                id="nitya-address"
                rows={3}
                autoComplete="street-address"
                aria-invalid={Boolean(errors.address)}
                className="min-h-20 resize-y"
                {...register("address")}
              />
            </Field>

            <Field
              id="nitya-pan"
              label={
                <>
                  {t("pan")}{" "}
                  <span className="font-normal text-muted-foreground/70">({t("optional")})</span>
                </>
              }
              hint={t("pan_hint")}
              error={fieldError("pan")}
            >
              <Input
                id="nitya-pan"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={10}
                aria-invalid={Boolean(errors.pan)}
                className="h-11 max-w-56 font-mono uppercase"
                {...register("pan")}
              />
            </Field>

            {/*
              What is actually being authorised, directly above the button that
              authorises it.

              Not a checkbox. A tickbox would turn an explanation into a chore and
              would let somebody consent without reading — this is the screen a
              donor will later say they did or did not understand, so it states the
              three facts in plain words where the eye already is: it repeats, it
              can be stopped, and each month brings its own receipt.
            */}
            <div className="relative overflow-hidden rounded-xl border border-brand-gold/30 bg-linear-to-br from-brand-gold/10 via-card to-blossom/8 p-4 dark:from-brand-gold/8 dark:to-brand-purple/8">
              {/* The terms of a ten-year instruction, on the warmest
                  surface in the form rather than in a grey box — because
                  this is the part worth reading, and a grey box is the
                  universal signal for the part nobody reads.

                  A lotus watermark sat in the corner here and has been
                  taken out: at 15% over a dark gradient, clipped by the
                  panel's own `overflow-hidden`, it did not read as a
                  flower — it read as a smudge on the one panel that most
                  needs to look exact. Ornament that cannot be seen
                  properly is not ornament. The gradient and the gold
                  bullets carry this panel instead. */}
              <p className="relative flex items-center gap-2 text-[13px] font-semibold tracking-tight">
                <Repeat
                  className="size-3.5 shrink-0 text-brand-gold-deep dark:text-brand-gold"
                  aria-hidden="true"
                />
                {t("mandate_title")}
              </p>
              <ul className="relative mt-2.5 space-y-1.5">
                {mandatePoints.map((point) => (
                  <li
                    key={point}
                    className="flex gap-2 text-xs leading-relaxed text-muted-foreground"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-[6px] size-1 shrink-0 rounded-full bg-brand-gold-deep dark:bg-brand-gold"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

                <div className="flex flex-col gap-1.5">
                  <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                    <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    {t("secure")}
                  </p>
                  <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                    <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    {t("schedule_note")}
                  </p>
                  <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                    <Lock className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    {t("receipt_note")}
                  </p>
                  <p className="text-[11px] leading-relaxed text-muted-foreground/80">
                    {t.rich("terms", {
                      terms: (chunks) => (
                        <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
                          {chunks}
                        </Link>
                      ),
                      refund: (chunks) => (
                        <Link href="/refund" className="underline underline-offset-2 hover:text-foreground">
                          {chunks}
                        </Link>
                      ),
                      privacy: (chunks) => (
                        <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
                          {chunks}
                        </Link>
                      ),
                    })}
                  </p>
                </div>

                {/* The phone's way out, and the only one it has now that the ✕
                    is desktop-only. Last thing on the page, below the terms,
                    under the submit button in reading order and far below it
                    on screen — a donor has to mean it to get here, which is
                    the whole point. A ghost link rather than a button: it is
                    an exit, not an option being offered. */}
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={stage !== "form"}
                  className="mx-auto -mb-1 rounded-full px-4 py-2 text-xs text-muted-foreground/70 underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 sm:hidden"
                >
                  {t("exit_leave_quiet")}
                </button>
          </div>

          {/* ------------------------------------------------ the action bar */}
          {/*
            Pinned to the bottom of the screen rather than sitting at the end
            of the form. On a phone the fields run well past one viewport, and
            a submit button that has to be scrolled to is a button that gets
            abandoned — this way the amount being pledged and the way to pledge
            it are on screen the whole time.

            `env(safe-area-inset-bottom)` keeps it clear of the iPhone home
            indicator, and the error moved up here from the body because a
            failure that happens while the donor is scrolled halfway up the
            form is a failure they never see.
          */}
          <div className="shrink-0 border-t border-brand-gold/25 bg-linear-to-t from-brand-gold/12 to-card/80 px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-sm">
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {t(`errors.${error}`)}
              </p>
            )}

            {/* `animatedBorder` is this site's mark for the one real call to
                action on a screen — a comet of light around the rim, pure CSS
                (`.cta-trace`). The pledge button is exactly that, and it is
                the same treatment the hero's own button wears. */}
            <Button
              type="submit"
              animatedBorder
              disabled={stage !== "form"}
              className="h-12 w-full gap-2 rounded-full text-base font-semibold shadow-lg shadow-brand-gold/25"
            >
              {stage === "form" ? (
                <>
                  <HandHeart className="size-4" aria-hidden="true" />
                  {t("submit", { amount: monthlyLabel })}
                </>
              ) : (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  {t(stage)}
                </>
              )}
            </Button>
          </div>
        </form>

        {/* ------------------------------------------- "leave this form?" */}
        {/*
          Inside the popup rather than a dialog of its own, so focus stays
          where it already is and there is no second overlay to tab out of.
          Two plain choices, the gentler one first and visually dominant: this
          panel exists to catch a mis-tap, so its default has to be "stay".
        */}
        {exitAsk && (
          <div
            role="alertdialog"
            aria-label={t("exit_title")}
            className="absolute inset-0 z-10 flex items-end justify-center bg-background/80 p-5 backdrop-blur-sm sm:items-center"
          >
            <div className="w-full max-w-sm rounded-2xl border border-brand-gold/30 bg-card p-5 shadow-xl">
              <p className="fraunces-display text-lg leading-tight tracking-tight text-foreground">
                {t("exit_title")}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {t("exit_body")}
              </p>
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={onClose}
                  className="rounded-full"
                >
                  {t("exit_leave")}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  autoFocus
                  onClick={() => setExitAsk(false)}
                  className="rounded-full"
                >
                  {t("exit_stay")}
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** One of the three figures in the running summary. */
function Figure({ label, value, emphasis }) {
  return (
    /* Plain on purpose. This block had a gold-through-rose-to-purple gradient
       behind it and it fought everything around it: three numbers meant to be
       compared do not want decoration between them, they want to be legible.
       What is left is the structure — `bg-border` showing through the 1px gaps
       as hairlines, and no outer border at all — plus the one piece of colour
       that carries meaning, the monthly figure in `text-primary`. */
    <div className="bg-muted/50 px-2 py-2.5">
      <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-0.5 text-sm font-semibold tabular-nums",
          emphasis && "text-primary",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Field({ id, label, hint, error, children }) {
  return (
    <div className="flex flex-col gap-1.5">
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
