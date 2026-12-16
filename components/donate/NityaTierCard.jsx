import { getTranslations, getFormatter } from "next-intl/server";
import { Flame, HandPlatter, HeartHandshake, Star, Wheat } from "lucide-react";
import { PledgeButton } from "@/components/donate/NityaProvider";
import { Blossom, Leaf, Lotus } from "@/components/site/Ornaments";
import { Reveal } from "@/components/site/OrnamentMotion";
import { yearlyFor } from "@/lib/donations/nitya";
import { cn } from "@/lib/utils";

/**
 * The glyph for each seva, chosen from what the money actually buys rather
 * than from what a donation page usually wears. Deep Seva is lamp oil, so a
 * flame; Prasadam Seva is a plate carried out to somebody, so the platter;
 * Bhoga Seva is fruit, milk and grains, so the ear of wheat. Nitya Sevak is a
 * standing share in all of it, which has no object — the clasped hands are the
 * nearest honest thing, and it is the one card whose icon means "you and the
 * temple" rather than a commodity.
 *
 * All four are lucide at one stroke weight, which is the set the rest of this
 * site uses. None carries information the card's own words do not, so each is
 * hidden from the accessibility tree with the medallion around it.
 */
const TIER_ICONS = {
  d11: Flame,
  d21: HandPlatter,
  d51: Wheat,
  d108: HeartHandshake,
};

/**
 * One nitya seva pledge, priced the way the donor decides it.
 *
 * The per-day figure leads and the monthly charge sits under it, which is the
 * one real design decision on this page and the opposite of how a subscription
 * is normally sold. The reason is not persuasion, it is accuracy: the seva
 * genuinely is daily — the deity is offered bhoga six times a day whether or
 * not anyone gave that morning — and the month is only the interval the bank
 * collects on. Leading with ₹1,530 would describe the bank's convenience;
 * leading with ₹51 a day describes the thing being funded.
 *
 * Both figures are on the card regardless, and so is the yearly total, because
 * the honest version of "₹11 a day" has to show what it actually adds up to.
 * Anything else is the trick where a gym membership costs "less than a coffee".
 *
 * ── On giving three of these four no colour at all ──
 *
 * The draft before this one gave every tier its own accent — gold, leaf, rose,
 * purple — on the theory that colour is what makes a page feel like a temple's
 * rather than a billing form's. It does, but not here: four cards each
 * shouting in a different colour is four cards of equal weight, and the
 * recommended tier stopped being recommended. Emphasis is relative, so
 * something has to be quiet.
 *
 * So the bold colour moved out to the page around these, where it belongs, and
 * the cards went back to doing one job: making ₹51 a day the obvious choice
 * and the other three easy to compare against it. The featured card is the
 * only one with a filled button, a tinted ground, a shadow and — above `lg`,
 * where they sit in a row — a physical lift out of the line. On a phone they
 * stack and the badge carries it alone.
 *
 * The flowers are what lets the cards stay quiet without going cold: a corner
 * sprig and a lotus in the divider, drawn from the same ornament set as the
 * rest of the page and at ornament weight. They read as the border of a
 * devotional print, which is the register this page wants, and they cost the
 * cards none of their hierarchy because all four wear the same ones — only the
 * featured card shows them at full strength.
 *
 * A server component with one client wrapper, as `GitaTierCard` is: `Reveal`
 * brings the card up as it enters view, staggered by `index`, and renders the
 * card still for anyone who has asked for no motion.
 */
export async function NityaTierCard({ tier, index = 0 }) {
  const t = await getTranslations("donate.nitya");
  const format = await getFormatter();

  const featured = Boolean(tier.featured);
  const Icon = TIER_ICONS[tier.key] ?? Flame;

  return (
    /* 70ms apart, which is inside the 30–50ms-per-item band the grid rules ask
       for once you account for four items rather than a long list — slow
       enough to read as a sequence, quick enough that the fourth card is not
       still arriving when the thumb reaches it. */
    <Reveal className="h-full" delay={index * 0.07}>
      <article
        className={cn(
          "group relative flex h-full flex-col rounded-2xl border bg-card p-6 transition-shadow",
          featured
            /* Lifted with `translate`, not margins. The grid stretches every
               card to the row's height, so a negative margin would shorten
               this one and push its content out of the bottom; a transform
               moves the painted box and leaves the layout alone. */
            ? "border-primary shadow-xl shadow-primary/10 ring-1 ring-primary/20 lg:-translate-y-3"
            : "border-border hover:shadow-md",
        )}
      >
        {/* The tint, on the featured card only. Fading out before it reaches
            the note so the colour is in the card rather than behind the words. */}
        {featured && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-28 rounded-t-2xl bg-linear-to-b from-primary/10 to-transparent"
          />
        )}

        {/* The corner sprig. Top right, because that is the one corner that
            stays empty in both languages — the name is set against the left and
            the price block below it is shorter still. Two marks only, a leaf
            laid back and a blossom at its tip: the same pairing the section
            rules use, so this is the page's own vocabulary and not a sticker.

            Quiet on the three plain cards, full strength on the featured one,
            so even the ornament agrees about which card is the answer. */}
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-3.5 right-3.5 inline-flex items-end gap-0.5 transition-opacity duration-500",
            featured ? "opacity-90" : "opacity-45 group-hover:opacity-80",
          )}
        >
          <Leaf className="size-3 -rotate-[26deg]" />
          <Blossom className="size-2.5" tone={featured ? "rose" : "cream"} />
        </span>

        {featured && (
          <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-primary px-3 py-1 text-xs font-semibold whitespace-nowrap text-primary-foreground">
            <Star className="size-3 fill-current" aria-hidden="true" />
            {t("tier_featured")}
          </span>
        )}

        <div className="relative flex flex-1 flex-col">
          {/* The medallion and the seva's name, on one line.

              Two nested elements, and they have to be two: the outer disc takes
              the hover — a step up in scale and a warmer rim — while the glyph
              inside carries the idle sway. An animated `transform` beats a
              `scale` utility on the same element outright, so if they shared a
              box one of the two would simply never fire. */}
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className={cn(
                "inline-flex size-11 shrink-0 items-center justify-center rounded-full ring-1 transition-[transform,background-color,color,box-shadow] duration-300 group-hover:scale-105",
                featured
                  ? "bg-primary/15 text-primary ring-primary/25 group-hover:bg-primary/20 group-hover:ring-primary/40"
                  : "bg-muted text-muted-foreground ring-border group-hover:bg-brand-gold/10 group-hover:text-brand-gold-deep group-hover:ring-brand-gold/30",
              )}
            >
              <Icon
                className="size-5 animate-seva-sway"
                strokeWidth={1.75}
                /* Phase, not delay-before-starting: the cycle is 5.5s, so
                   0.9s steps put the four medallions at four different points
                   of it and the row never rises as one. */
                style={{ animationDelay: `${index * 0.9}s` }}
              />
            </span>

            {/* The seva's name, as a label. A pricing card that opens with a
                number makes the reader work out what the number is for; one
                that opens with the name lets them skip the whole card if it is
                not theirs. `pr-6` keeps the longer Hindi names clear of the
                corner sprig. */}
            <h3
              className={cn(
                "pr-6 text-base font-semibold tracking-tight text-balance",
                featured && "text-primary",
              )}
            >
              {t(`tiers.${tier.key}.name`)}
            </h3>
          </div>

          {/* The price. `tabular-nums` so a row of these line up down the
              grid, and `items-baseline` so "a day" sits on the number's
              baseline rather than beside its cap height. The featured card
              gets one step more on the scale and nothing else — size is the
              cheapest emphasis there is and the only one that survives being
              printed in greyscale. */}
          {/* No gap: the figure and its unit are one token now — "₹51/day",
              not "₹51   a day". A slash is how a rate is written on a price
              list and it survives being read at a glance across four cards,
              which three words in a row do not. */}
          <p className="mt-5 flex items-baseline">
            <span
              className={cn(
                "font-semibold tracking-tight tabular-nums",
                featured ? "text-5xl text-primary" : "text-4xl",
              )}
            >
              ₹{format.number(tier.perDay)}
            </span>
            <span className="text-base font-medium text-muted-foreground">
              {t("per_day")}
            </span>
          </p>

          <p className="mt-2 text-sm text-muted-foreground tabular-nums">
            {t("tier_monthly", { amount: format.number(tier.amount) })}
          </p>

          {/* The divider between the price and what it buys — the one piece of
              structure inside the card, and what lets the eye compare four
              prices without reading four paragraphs. `SectionRule`'s figure
              rebuilt at card scale rather than the component itself, which
              carries the page's own max-width and gutters. */}
          <span aria-hidden="true" className="mt-5 flex items-center gap-2">
            <span className="h-px flex-1 bg-linear-to-r from-transparent to-border" />
            <Lotus className={cn("size-4 shrink-0", !featured && "opacity-70")} />
            <span className="h-px flex-1 bg-linear-to-l from-transparent to-border" />
          </span>

          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
            {t(`tiers.${tier.key}.note`)}
          </p>

          {/* `mt-auto` keeps every button in the row on one line however long
              the four notes come out in either language. */}
          <div className="mt-auto pt-6">
            <PledgeButton
              amount={tier.amount}
              variant={featured ? undefined : "outline"}
              className="w-full"
            >
              {t("tier_cta")}
            </PledgeButton>
            <p className="mt-2.5 text-center text-xs text-muted-foreground/80 tabular-nums">
              {t("tier_yearly", { amount: format.number(yearlyFor(tier.amount)) })}
            </p>
          </div>
        </div>
      </article>
    </Reveal>
  );
}
