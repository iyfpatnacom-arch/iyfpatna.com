import { setRequestLocale, getTranslations } from "next-intl/server";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  CreditCard,
  HandHeart,
  Mail,
  Phone,
  ReceiptIndianRupee,
  Repeat,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { NityaProvider, PledgeButton } from "@/components/donate/NityaProvider";
import { NityaTierCard } from "@/components/donate/NityaTierCard";
import { NityaTestCard } from "@/components/donate/NityaTestCard";
import { DiyaRow, SevaMandala } from "@/components/donate/NityaOrnaments";
import {
  FloralSprig,
  ScallopEdge,
  SectionRule,
  VineSpray,
} from "@/components/site/Ornaments";
import { PushpaVarsha, Sway } from "@/components/site/OrnamentMotion";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { routing } from "@/i18n/routing";
import { getFlag } from "@/lib/flags";
import { NITYA_TEST_FLAG, NITYA_TIERS, defaultTier } from "@/lib/donations/nitya";
import { DONATE_HREF } from "@/lib/donate-href";
import {
  DONATION_COMPLIANCE,
  DONATION_HELPLINE,
  NITYA_SEVA,
  ORG,
} from "@/lib/site-config";

/*
 * Nothing on this page is decided by today's date — the tiers, the arithmetic
 * and the promises are the same in February as in Kartik. So it could be fully
 * static; it re-renders hourly only because `donations.open` is a database
 * flag the temple expects to take effect without a deploy, exactly as on
 * /donate and /donate/gita-marathon.
 */
export const revalidate = 3600;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "donate.nitya" });
  return { title: t("title"), description: t("subtitle") };
}

/* Shared with /donate, deliberately: the promises are the same promises, and a
   donor who read them on one page must not find them reworded on the other. */
const TRUST_ROW = [
  { key: "tax", Icon: BadgeCheck },
  { key: "receipt", Icon: ReceiptIndianRupee },
  { key: "methods", Icon: CreditCard },
  { key: "registered", Icon: ShieldCheck },
];

/**
 * The three answers that decide whether somebody starts a standing order.
 *
 * Each on its own colour from the ornament palette rather than three cards of
 * the same primary — the three are different kinds of reassurance and reading
 * as one block was what made them skippable. Tone classes are spelled out
 * rather than built from the key, because Tailwind reads source text and a
 * composed class name is a class that is not in the stylesheet.
 */
const ASSURANCES = [
  {
    key: "stop",
    Icon: XCircle,
    emblem: "border-blossom-deep/45 bg-blossom/20 text-blossom-deep dark:text-blossom",
    edge: "border-blossom-deep/30",
    wash: "from-blossom/12",
  },
  {
    key: "receipt",
    Icon: ReceiptIndianRupee,
    emblem: "border-leaf-deep/40 bg-leaf-deep/15 text-leaf-deep",
    edge: "border-leaf-deep/30",
    wash: "from-leaf-deep/10",
  },
  {
    key: "schedule",
    Icon: CalendarClock,
    emblem: "border-brand-purple/40 bg-brand-purple/15 text-brand-purple",
    edge: "border-brand-purple/30",
    wash: "from-brand-purple/10",
  },
];

/** The bullet colours "what it funds" cycles through, in order. */
const FUND_DOTS = [
  "bg-brand-gold",
  "bg-leaf-deep",
  "bg-blossom-deep",
  "bg-brand-purple",
  "bg-brand-gold-deep",
  "bg-leaf-deep",
];

/**
 * /donate/nitya-seva — the monthly standing order.
 *
 * Its own page rather than a card on /donate for the same reason the Gita
 * Marathon has one, and more so. Every other seva asks for an amount; this one
 * asks for a *habit*, and the shape of the ask is different all the way down:
 * the price list is in rupees a day, the form collects a bank mandate rather
 * than a payment, the confirmation is not a receipt, and the single most
 * important thing on the page is how to stop.
 *
 * The price list comes first, straight under the hero, because this page is
 * the target of a printed QR code in the temple courtyard: somebody scanning it
 * has already decided to give and is looking for the amount, not for an
 * argument. Making them scroll past three reassurance cards to find ₹51 a day
 * would be answering a question they have not asked yet.
 *
 * The assurances then sit immediately below the prices rather than in a
 * footer, because that *is* where the question gets asked. The objection to a
 * standing order is never the amount — ₹11 a day is not what anybody hesitates
 * over — it is the fear of a charge they cannot find the end of, and that
 * thought arrives the moment the amount does. It is answered in the next
 * screenful, and again in the FAQ, and the cancel link is in the pledge email.
 *
 * On how it looks: this page is dressed closer to the home hero and the
 * festival poster than to the rest of /donate, and that is deliberate. The
 * first draft was correct and monochrome — one accent, four identical cards,
 * grey rules — and it read as a billing form for a subscription, which is
 * exactly the thing a nitya seva pledge must not feel like. So it borrows the
 * site's own temple vocabulary rather than inventing a style: the lotus rules
 * that separate the home page's sections, the vine sprays from the hero and
 * the footer, the scalloped lip, the flower shower that falls over the darshan
 * photograph, and lamps, which are literally what the first tier pays for.
 * Every one of them is `aria-hidden` ornament and every one of them holds
 * still under `prefers-reduced-motion`.
 *
 * Underneath it is the ordinary nitya seva from `SEVA_LIST`: each monthly
 * charge becomes a `Donation` row with the same seva key, the same 80G receipt
 * builder and the same line in the temple's totals as a gift given by hand (see
 * `lib/donations/nitya-settle.js`). Nothing about this page is a second
 * donation ledger, and that is the point of it.
 */
export default async function NityaSevaPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("donate.nitya");
  /* The 80G block and the trust row are /donate's own words, read from there
     rather than copied into this namespace — one edit, both pages. */
  const tDonate = await getTranslations("donate");

  const donationsOpen = await getFlag("donations.open", true);
  /* The ₹1 test rung. Off by default, and off in production between test runs;
     /admin/flags revalidates this page when it is toggled, so the card appears
     and disappears on the next request rather than at the end of the hour this
     page is otherwise cached for. */
  const testTierOpen = await getFlag(NITYA_TEST_FLAG, false);
  const recommended = defaultTier();

  return (
    /* `?pledge=51` on this page opens the form on ₹51 a day, so a printed QR
       in the temple or a WhatsApp forward lands on a chosen pledge rather than
       on a price list. `?pledge=1` opens on the recommended tier. */
    <NityaProvider open={donationsOpen} testTier={testTierOpen}>
      {/* ------------------------------------------------------------ hero */}
      {/* The warm ground. A band of gold fading through rose to nothing,
          sitting behind the hero only — the page cools as it goes down, so the
          colour reads as light falling on the top of it rather than as a
          coloured page. `-z-10` keeps it under the content without taking it
          out of the flow's height. */}
      <div className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] bg-linear-to-b from-brand-gold/18 via-blossom/8 to-transparent dark:from-brand-gold/12 dark:via-brand-purple/8"
        />
        {/* The mandala, off the top-right corner and turning once every four
            minutes. Hidden on a phone, where it would sit under the headline
            rather than beside it. */}
        <SevaMandala className="animate-mandala pointer-events-none absolute top-1/2 -right-28 -z-10 hidden size-80 text-brand-gold/25 sm:block dark:text-brand-gold/20" />

        {/* Vine sprays at the shoulders, as the home hero and the footer wear
            them. Withheld below `sm` for the same reason the hero withholds
            them: on a phone they would land on the type. */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 hidden opacity-70 sm:block"
          aria-hidden="true"
        >
          <Sway className="absolute -top-8 -left-10" origin="top left">
            <VineSpray className="size-40 lg:size-48" />
          </Sway>
          <Sway
            className="absolute -top-8 -right-10"
            origin="top right"
            delay={1.7}
            duration={10.5}
          >
            <VineSpray flip className="size-40 lg:size-48" />
          </Sway>
        </div>

        <div className="mx-auto w-full max-w-6xl px-4 pt-12 pb-4 sm:px-6 sm:pt-16">
          <Link
            href="/donate"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {tDonate("title")}
          </Link>

          {/* Centred, unlike /donate's left-aligned hero. An altar is
              symmetrical and the lamps below want a centre line to stand on. */}
          <div className="mx-auto mt-6 max-w-3xl text-center">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/40 bg-brand-gold/10 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-gold-deep uppercase dark:text-brand-gold">
              <Sparkles className="size-3" aria-hidden="true" />
              {t("eyebrow")}
            </p>

            {/* `fraunces-display` — the face the course landing pages already
                head themselves with. A softened serif reads "temple" where a
                geometric sans reads "checkout", it is already loaded, and it
                already neutralises its own variation axes and negative
                tracking under `[lang="hi"]`, where matras detach at tight
                tracking. The weight class comes off: the face sets its own. */}
            <h1 className="fraunces-display mt-4 text-4xl leading-tight tracking-tight text-balance sm:text-5xl md:text-6xl">
              {t("title")}
            </h1>

            {/* The lamps. Between the headline and the paragraph rather than
                beside them: this is the one image on the page and it is what
                the first tier literally buys, so it sits where a photograph
                would on any other hero. */}
            <div className="relative mt-7">
              <span
                aria-hidden="true"
                className="animate-glow-pulse pointer-events-none absolute inset-x-1/4 -top-4 bottom-0 rounded-full bg-brand-gold/30 blur-2xl"
              />
              <DiyaRow className="relative" />
            </div>

            <p className="mx-auto mt-7 max-w-2xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
              {t("subtitle")}
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/30 bg-brand-gold/8 px-3 py-1 text-xs font-medium text-foreground/80">
                <Repeat className="size-3.5 text-brand-gold-deep dark:text-brand-gold" aria-hidden="true" />
                {t("badge_monthly")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blossom-deep/30 bg-blossom/10 px-3 py-1 text-xs font-medium text-foreground/80">
                <XCircle className="size-3.5 text-blossom-deep dark:text-blossom" aria-hidden="true" />
                {t("badge_cancel")}
              </span>
            </div>

            {/* `#pledge` so the CTA row is linkable from elsewhere on the
                site. A QR code should point at `?pledge=51` instead, which
                opens the form rather than merely scrolling to it. */}
            <div
              id="pledge"
              className="mt-8 flex scroll-mt-24 flex-col items-center justify-center gap-3 sm:flex-row"
            >
              <PledgeButton animatedBorder amount={recommended.amount}>
                <HandHeart className="size-4" aria-hidden="true" />
                {t("cta", { amount: recommended.perDay })}
              </PledgeButton>
              <Button
                size="lg"
                variant="outline"
                className="rounded-full"
                render={<a href="#tiers" />}
              >
                {t("cta_secondary")}
              </Button>
            </div>

            <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-3">
              {TRUST_ROW.map(({ key, Icon }) => (
                <li
                  key={key}
                  className="inline-flex items-center gap-2 text-sm text-muted-foreground"
                >
                  <Icon
                    className="size-4 shrink-0 text-brand-gold-deep dark:text-brand-gold"
                    aria-hidden="true"
                  />
                  {tDonate(`trust.${key}`)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <SectionRule className="mt-12" />

      <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20">
        {/* ------------------------------------------------------- tiers */}
        <section id="tiers" className="mt-12 scroll-mt-24">
          <div className="text-center">
            <FloralSprig className="mb-4" />
            <h2 className="fraunces-display text-3xl leading-tight tracking-tight sm:text-4xl">
              {t("tiers_title")}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
              {t("tiers_subtitle", { days: NITYA_SEVA.daysPerMonth })}
            </p>
          </div>

          {/* `lg:pt-7` is headroom for the featured card's lift: it rises 12px
              out of the row and its badge sits above that, so without the
              padding the badge would crop against the subtitle. `lg:gap-6`
              because a raised card needs air to read as raised rather than as
              misaligned. */}
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6 lg:pt-7">
            {NITYA_TIERS.map((tier, index) => (
              <NityaTierCard key={tier.key} tier={tier} index={index} />
            ))}
          </div>

          {testTierOpen && <NityaTestCard />}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t.rich("tiers_custom", {
              /* A custom amount is a tap away in the same dialog rather than a
                 second form, so this is a sentence with a button in it. */
              give: (chunks) => (
                <PledgeButton
                  size="sm"
                  variant="link"
                  className="h-auto px-0 align-baseline text-sm font-semibold"
                >
                  {chunks}
                </PledgeButton>
              ),
            })}
          </p>
        </section>

        {/* -------------------------------------------------- assurances */}
        {/* Directly under the prices, which is the second-best place for them
          and the one the page asked for in the end. Somebody who has just read
          "₹51 a day" has exactly one question — what happens if I want to stop
          — and these three answer it in the place where it gets asked. See the
          note on this page's own doc comment. */}
        <section className="mt-16 grid gap-5 sm:grid-cols-3">
          {ASSURANCES.map(({ key, Icon, emblem, edge, wash }) => (
            <div
              key={key}
              className={cn(
                "relative overflow-hidden rounded-2xl border bg-card p-5",
                edge,
              )}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-b to-transparent ${wash}`}
              />
              <div className="relative">
                <span className={`grid size-10 place-items-center rounded-full border ${emblem}`}>
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <h2 className="mt-3.5 text-[15px] font-semibold tracking-tight">
                  {t(`assurances.${key}.title`)}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {t(`assurances.${key}.body`)}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* ------------------------------------------------ what it funds */}
        {/* The one panel on the page with a ground of its own, and a scalloped
            lip along the bottom of it — the lobed edge the poster puts under a
            curtain. It is the section that lists what the money actually does,
            so it is the one worth framing. */}
        <section className="relative mt-16 overflow-hidden rounded-3xl border border-brand-gold/25 bg-linear-to-br from-brand-gold/10 via-card to-blossom/10 p-6 pt-10 sm:p-9 sm:pt-12 dark:from-brand-gold/8 dark:to-brand-purple/10">
          {/* A valance along the top, which is what this lip is on the poster
              — the lobed edge under a curtain top, not a plinth. Its own
              `patternId` because a page may hold more than one of these and
              duplicate SVG ids resolve to whichever came first. */}
          <ScallopEdge
            className="absolute inset-x-0 top-0 text-brand-gold/35"
            patternId="nitya-scallop"
          />
          <h2 className="fraunces-display text-3xl leading-tight tracking-tight sm:text-4xl">
            {t("what_title")}
          </h2>
          <ul className="mt-6 grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
            {t.raw("what_points").map((point, index) => (
              <li
                key={point}
                className="flex gap-3 text-[15px] leading-relaxed text-muted-foreground"
              >
                <span
                  aria-hidden="true"
                  className={`mt-[9px] size-2 shrink-0 rounded-full ${
                    FUND_DOTS[index % FUND_DOTS.length]
                  }`}
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* -------------------------------------------------- how it works */}
        <section className="mt-16">
          <h2 className="fraunces-display text-3xl leading-tight tracking-tight sm:text-4xl">
            {t("how_title")}
          </h2>

          {/* The same numbered milestone track /donate, the schedule and the
            festival pages use, so they all read as one system — with the
            numerals in gold here rather than in the flat primary, which is the
            only change this page makes to it. */}
          <ol className="mt-8 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-4">
            {t.raw("how_steps").map((step, index, steps) => {
              const isLast = index === steps.length - 1;
              return (
                <li key={step.title} className="relative flex flex-col">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute top-5 left-10 hidden h-px w-[calc(100%-1.5rem)] bg-linear-to-r from-brand-gold/50 to-border lg:block"
                    />
                  )}
                  <span className="relative z-10 grid size-10 place-items-center rounded-full border border-brand-gold/35 bg-brand-gold/12 text-xs font-semibold text-brand-gold-deep tabular-nums dark:text-brand-gold">
                    {index + 1}
                  </span>
                  <h3 className="mt-3 text-[15px] font-semibold tracking-tight text-balance">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>

        {/* ------------------------------------------------------- the FAQ */}
        <section className="mt-16">
          <h2 className="fraunces-display text-3xl leading-tight tracking-tight sm:text-4xl">
            {t("faq_title")}
          </h2>
          <div className="mt-6 divide-y divide-border/70 overflow-hidden rounded-2xl border border-border">
            {t.raw("faq").map((item) => (
              /* Plain disclosure rather than a controlled accordion: it needs
                 no JavaScript, it is keyboard-operable for free, and the
                 answers are short enough that nobody has to hunt. */
              <details key={item.q} className="group bg-card open:bg-brand-gold/[0.04]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15px] font-medium transition-colors hover:bg-brand-gold/8 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                  {item.q}
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-xl leading-none text-brand-gold-deep transition-transform group-open:rotate-45 dark:text-brand-gold"
                  >
                    +
                  </span>
                </summary>
                <p className="px-5 pb-4 text-sm leading-relaxed text-muted-foreground">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* ------------------------------------------- tax, 10BE and help */}
        <section className="mt-16 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <ReceiptIndianRupee
                className="size-4 shrink-0 text-leaf-deep"
                aria-hidden="true"
              />
              {tDonate("tax_title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {tDonate("tax_body", {
                act: DONATION_COMPLIANCE.trustAct,
                registration: DONATION_COMPLIANCE.registration,
                pan: DONATION_COMPLIANCE.pan,
                urn: DONATION_COMPLIANCE.eightyGUrn,
              })}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Phone className="size-4 shrink-0 text-brand-purple" aria-hidden="true" />
              {t("help_title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {t("help_body")}
            </p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <a
                  href={`tel:${DONATION_HELPLINE.replace(/\s+/g, "")}`}
                  className="inline-flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Phone className="size-3.5 opacity-70" aria-hidden="true" />
                  {DONATION_HELPLINE}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${ORG.email}`}
                  className="inline-flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Mail className="size-3.5 opacity-70" aria-hidden="true" />
                  {ORG.email}
                </a>
              </li>
            </ul>
          </div>
        </section>

        {/* ----------------------------------------------------- last call */}
        {/* The flower shower falls here and nowhere else on the page. Pushpa-
            varsha is an offering made over the deity, so it belongs on the one
            panel that is an invitation rather than an explanation — and
            putting it behind the hero's lamps as well would have been two
            things moving above the fold. It renders nothing at all for a
            visitor who has asked for no motion. */}
        <section className="relative mt-12 overflow-hidden rounded-3xl border border-brand-gold/30 bg-linear-to-br from-brand-gold/15 via-blossom/10 to-brand-purple/12 p-6 text-center sm:p-10 dark:from-brand-gold/10 dark:via-blossom/8 dark:to-brand-purple/15">
          <PushpaVarsha />
          <div className="relative">
            <FloralSprig className="mb-4" />
            <h2 className="fraunces-display mx-auto max-w-2xl text-2xl leading-tight tracking-tight text-balance sm:text-3xl">
              {t("final_title")}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
              {t("final_body")}
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <PledgeButton animatedBorder amount={recommended.amount}>
                <HandHeart className="size-4" aria-hidden="true" />
                {t("cta", { amount: recommended.perDay })}
              </PledgeButton>
              {/* The way out for somebody who has read all this and would
                rather give once. Not a failure — a one-time gift is a gift,
                and burying the alternative is how a page starts feeling like a
                funnel. */}
              <Button
                size="lg"
                variant="ghost"
                className="rounded-full"
                render={<a href={DONATE_HREF} />}
              >
                {t("cta_one_time")}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </NityaProvider>
  );
}
