import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { IkImage } from "@/components/media/IkImage";
import { ArrowUpRight } from "lucide-react";
import {
  HERO_IMAGE,
  ORG,
  YATRA_ENABLED,
  YATRA_URL,
  yatraIsExternal,
} from "@/lib/site-config";
import { TodayPills } from "./TodayPills";
import {
  ARCH_CLIP_ID,
  ArchClipDef,
  ArchFrame,
  Curtains,
  VineSpray,
} from "@/components/site/Ornaments";
import { PushpaVarsha, Sway } from "@/components/site/OrnamentMotion";

/**
 * Home hero.
 *
 * The badge above the title is the most important line on the page: it is
 * where a first-time visitor learns that IYF Patna is ISKCON Patna's youth
 * wing and not an unaffiliated group using the name. It sits above the
 * headline rather than below it for exactly that reason.
 *
 * The photograph is a real IYF Patna group, and it earns its place by showing
 * who turns up — which the copy can only assert. It is `priority` because it
 * is the page's largest contentful paint.
 *
 * On a phone the hero is the name, one line saying whose youth wing this is,
 * and then the photograph with today's panchang floating on it — the app-home
 * arrangement, where the picture is the screen and one card sits on top of it.
 * The paragraph and the buttons stay behind `md:` because they are what makes
 * that screen feel like a web page: the dock already carries the navigation, and
 * the sections below the fold make the same offers at length.
 *
 * The badge renders twice by design rather than moving. Above `md` it is a
 * bordered pill sitting *above* the headline, which is where a first-time
 * visitor looks for it; on a phone it is a plain line *under* the headline,
 * where a bordered pill would be one box too many. Only one of the two is ever
 * in the layout, so only one is ever in the accessibility tree.
 *
 * `darshan` is this morning's deity photo, uploaded at /admin/darshan. When
 * there is one it takes the photograph's place, with its date on it — always
 * the date rather than "today", because this page is cached and a label
 * computed at render would still say "today" for a while after midnight. With
 * no upload ever made, the group photo stays.
 */
export function Hero({ darshan = null }) {
  const t = useTranslations("home");
  const format = useFormatter();

  return (
    <section className="relative overflow-hidden">
      <HeroAura />
      <HeroVines />
      <ArchClipDef />

      <div className="relative mx-auto grid w-full max-w-6xl gap-5 px-4 pt-5 pb-10 sm:px-6 sm:py-20 md:gap-10 md:py-16 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-14">
        <div>
          <p className="hidden items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground md:mb-6 md:inline-flex">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            {t("badge")}
          </p>

          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-balance md:text-5xl md:leading-[1.05] lg:text-6xl">
            {t("title")}
          </h1>

          <p className="mt-2 flex items-center gap-2 text-[13px] text-muted-foreground md:hidden">
            <span
              className="size-1.5 shrink-0 rounded-full bg-primary"
              aria-hidden="true"
            />
            {t("badge")}
          </p>

          <p className="mt-5 hidden max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg md:block">
            {t("subtitle")}
          </p>

          <div className="mt-8 hidden flex-wrap items-center gap-3 md:flex">
            <Button
              size="lg"
              animatedBorder
              className="rounded-full px-5"
              render={<Link href="/programs" />}
            >
              {t("cta_primary")}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="rounded-full px-5"
              render={<Link href="/about" />}
            >
              {t("about_cta")}
            </Button>
          </div>

          {/* The empty space under the buttons is exactly what this fills. */}
          <TodayPills className="mt-9 hidden md:block" />

          <p className="mt-9 hidden max-w-2xl border-l-2 border-primary/40 pl-4 text-sm leading-relaxed text-muted-foreground md:block">
            {t("parent_strip")}{" "}
            <span className="text-foreground/70">{ORG.parentLegalName}</span>
          </p>
        </div>

        {/* The halo is a sibling rather than a child of the frame: the frame
            clips its own contents so the photograph keeps its corners, and a
            glow drawn inside it would be clipped along with them.

            The top margin is for the echo arch, not for the picture. The echo
            is drawn 6% of the picture's height *above* it, which is 27px on a
            phone and 45px at `sm` — and that overhang sits outside this box,
            so the grid's own gap does not know about it and the badge line
            above ends up touching the outer curve. The margin buys back the
            overhang and a little more. It is only needed while the hero is
            stacked; from `lg` the picture is beside the text, not under it. */}
        <div className="relative mt-8 sm:mt-12 lg:mt-0">
          <div
            className="animate-glow-pulse pointer-events-none absolute -inset-2 rounded-[2rem] bg-brand-gold/25 blur-2xl dark:bg-brand-gold/20"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-8 -left-8 size-40 rounded-full bg-brand-purple/25 blur-3xl"
            aria-hidden="true"
          />

          {/* The niche. `clip-path` cuts the cusped arch out of the top of
              the picture and <ArchFrame> draws the same opening back over it
              as a hairline, so the photograph sits in an arch the way the
              deity does on a temple altar. No `border` anywhere: a border
              follows the box, not the clip, and would have run straight
              across the lobes. */}
          <div
            className="relative aspect-4/5 w-full overflow-hidden bg-muted"
            style={{ clipPath: `url(#${ARCH_CLIP_ID})` }}
          >
            <IkImage
              src={darshan?.url ?? HERO_IMAGE}
              alt={darshan ? t("darshan_image_alt") : t("hero_image_alt")}
              fill
              priority
              sizes="(min-width: 1024px) 42vw, 100vw"
              className="object-cover"
            />
            {darshan ? (
              <p className="absolute top-[25%] left-3 z-10 flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
                <span className="size-1.5 rounded-full bg-brand-gold" aria-hidden="true" />
                {t("darshan_caption", {
                  date: format.dateTime(new Date(`${darshan.date}T00:00:00+05:30`), {
                    day: "numeric",
                    month: "short",
                    timeZone: "Asia/Kolkata",
                  }),
                })}
              </p>
            ) : null}
            <PushpaVarsha />
            <YatraPill />
            <TodayPills variant="overlay" className="md:hidden" />

            {/* Last child, and the only thing in here above the pills: for
                the first two seconds this layer is the whole picture. */}
            <Curtains />
          </div>

          {/* Sibling of the frame, not a child of it: inside, the clip would
              shave the stroke down its length, lose it altogether around the
              lobes, and cut the echo off at the picture's edge — and the echo
              runs outside the picture by design. */}
          <ArchFrame />
        </div>

        {/* The one thing the phone layout was missing.
            Everything else above `md:` is deliberately withheld on a phone —
            the paragraph and the desktop button row are what make the hero
            read as a web page rather than an app home, and the dock already
            carries the navigation. But withholding the paragraph is a
            judgement about reading; withholding every action is a dead end,
            and the fold ended on a photograph with nothing to do under it.
            So the copy stays behind `md:` and the actions come back, as a
            full-width pair under the picture where a thumb already is.
            `h-11` rather than the `lg` size's 36px: this is the one place on
            the page where a button is the primary touch target, and 44px is
            the floor for that. */}
        <div className="flex gap-3 md:hidden">
          <Button
            animatedBorder
            className="h-11 flex-1 rounded-full text-[15px]"
            render={<Link href="/programs" />}
          >
            {t("cta_primary")}
          </Button>
          <Button
            variant="outline"
            className="h-11 flex-1 rounded-full text-[15px]"
            render={<Link href="/about" />}
          >
            {t("about_cta")}
          </Button>
        </div>
      </div>
    </section>
  );
}

/**
 * "Book Vrindavan Yatra", pinned to the darshan photo.
 *
 * The darshan is the one picture people come back to every morning, so it is
 * where a standing offer gets seen. Right hand side, opposite the date
 * caption, so the two never overlap and the panchang card at the bottom stays
 * clear.
 *
 * It sits at a quarter of the way down rather than at the top because that is
 * where the arch springs: above that line the opening narrows into the lobes,
 * and a pill pinned to the corner would be cut in half by the clip.
 */
function YatraPill() {
  const t = useTranslations("yatra_promo");

  if (!YATRA_ENABLED) return null;

  const className =
    "group absolute top-[25%] right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-brand-gold py-1.5 pr-2.5 pl-3 text-xs font-semibold text-brand-ink shadow-[0_8px_20px_-6px_rgba(16,10,6,0.45)] ring-1 ring-white/40 transition-transform hover:scale-[1.04] active:scale-[0.97]";
  const content = (
    <>
      <span className="relative flex size-2" aria-hidden="true">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-ink/50" />
        <span className="relative inline-flex size-2 rounded-full bg-brand-ink" />
      </span>
      {t("darshan_pill")}
      <ArrowUpRight
        className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        aria-hidden="true"
      />
    </>
  );

  return yatraIsExternal ? (
    <a
      href={YATRA_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {content}
    </a>
  ) : (
    <Link href={YATRA_URL} className={className}>
      {content}
    </Link>
  );
}

/**
 * The warmth behind the hero.
 *
 * Two soft lamps, decorative and carrying no meaning — which is why the whole
 * layer is `aria-hidden` and inert to the pointer. It is kept faint on purpose:
 * the page's colour is supposed to come from the photograph and the gold
 * buttons, and an aura that competes with those turns a calm page into a busy
 * one.
 */
function HeroAura() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="animate-glow-pulse absolute -top-28 -left-24 size-72 rounded-full bg-brand-gold/15 blur-3xl" />
      <div className="absolute right-1/3 -bottom-40 size-80 rounded-full bg-brand-purple/10 blur-3xl" />
    </div>
  );
}

/**
 * Flowering vines in the hero's top corners.
 *
 * The one place on the site that quotes the invitation-card border directly,
 * painted the way the poster paints it — sage leaves, rose and cream blossoms,
 * gold hearts. Held at 70% rather than full strength, and pulled off-canvas on
 * both sides so the branches enter the frame rather than sitting inside it:
 * two complete botanical sprays either side of a headline is a wedding card,
 * not a home page, and the headline has to win.
 *
 * Opacity on the wrapper, not colour on it — these carry five colours of their
 * own now, so there is nothing for a `text-*` class to tint.
 *
 * Hidden below `sm`: on a phone the hero is the headline and the photograph
 * with nothing to spare around them, and the sprays would land on the type.
 */
function HeroVines() {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-0 hidden opacity-70 sm:block"
      aria-hidden="true"
    >
      <Sway className="absolute -top-6 -left-8" origin="top left">
        <VineSpray className="size-44 lg:size-52" />
      </Sway>
      <Sway
        className="absolute -top-6 -right-8"
        origin="top right"
        delay={1.7}
        duration={10.5}
      >
        <VineSpray flip className="size-44 lg:size-52" />
      </Sway>
    </div>
  );
}
