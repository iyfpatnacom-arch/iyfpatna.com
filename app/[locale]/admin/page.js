import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import {
  ArrowRight,
  BookOpen,
  Flag,
  HandCoins,
  HandHeart,
  GraduationCap,
  ImageUp,
  LineChart,
  Link2,
  QrCode,
  ScanLine,
  Sparkles,
  TicketPercent,
  Users,
  UserCog,
} from "lucide-react";
import {
  clerkConfigured,
  getSignedInUser,
  redirectSignedOut,
} from "@/lib/auth-config";
import { isMasterAdmin, scopesOf } from "@/lib/admin-users";
import { Panel } from "@/components/site/Panel";
import { getFestival } from "@/lib/gita-event/catalog";

/**
 * /admin — the way in.
 *
 * The admin screens are deliberately unlinked from the site's navigation:
 * the header row is already at its width budget, and a nav item only a
 * handful of accounts can use is noise for everyone else. But unlinked from
 * everywhere is how a tool gets forgotten, so this index is the one address
 * worth remembering, and it lists the rest.
 *
 * Two things shape the layout. The festival gets a card of its own at the top,
 * because during the week it runs it is the only screen anybody opens and its
 * two halves — the dashboard and the door — were previously reachable only by
 * going through the course register, which is a different event entirely. And
 * every card carries its own colour rather than one shared primary tint: eight
 * identical ochre tiles meant a volunteer had to read every label to find the
 * one they wanted, where a colour is recognised before the word is.
 */
export const dynamic = "force-dynamic";

/**
 * One colour per section, so the grid is scanned rather than read.
 *
 * Written out as whole class strings instead of a colour name spliced into a
 * template: Tailwind reads this file as text, and `bg-${tone}-500/12` is a
 * class it never sees and therefore never generates.
 *
 * Each tone is a tinted tile plus the border the card takes on hover. The
 * light/dark pair on the text is the same one `AdmitResult` uses — a 700 shade
 * on paper, a 300 on near-black — because a single mid shade fails one of the
 * two themes.
 */
const TONES = {
  emerald: {
    tile: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    hover: "group-hover:border-emerald-500/45",
  },
  sky: {
    tile: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
    hover: "group-hover:border-sky-500/45",
  },
  violet: {
    tile: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
    hover: "group-hover:border-violet-500/45",
  },
  orange: {
    tile: "bg-orange-500/12 text-orange-700 dark:text-orange-300",
    hover: "group-hover:border-orange-500/45",
  },
  pink: {
    tile: "bg-pink-500/12 text-pink-700 dark:text-pink-300",
    hover: "group-hover:border-pink-500/45",
  },
  teal: {
    tile: "bg-teal-500/12 text-teal-700 dark:text-teal-300",
    hover: "group-hover:border-teal-500/45",
  },
  indigo: {
    tile: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
    hover: "group-hover:border-indigo-500/45",
  },
  rose: {
    tile: "bg-rose-500/12 text-rose-700 dark:text-rose-300",
    hover: "group-hover:border-rose-500/45",
  },
  amber: {
    tile: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    hover: "group-hover:border-amber-500/45",
  },
  cyan: {
    tile: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
    hover: "group-hover:border-cyan-500/45",
  },
};

const SECTIONS = [
  { key: "donations", href: "/admin/donations", Icon: HandCoins, tone: "emerald" },
  { key: "registrations", href: "/admin/registrations", Icon: Users, tone: "sky" },
  { key: "free_courses", href: "/admin/course-registrations", Icon: GraduationCap, tone: "amber" },
  { key: "seva", href: "/admin/seva", Icon: HandHeart, tone: "cyan" },
  { key: "marathon", href: "/admin/gita-marathon", Icon: BookOpen, tone: "violet" },
  { key: "coupons", href: "/admin/coupons", Icon: TicketPercent, tone: "orange" },
  { key: "darshan", href: "/admin/darshan", Icon: ImageUp, tone: "pink" },
  { key: "settings", href: "/admin/settings", Icon: Link2, tone: "teal" },
  { key: "checkin", href: "/admin/check-in", Icon: QrCode, tone: "indigo" },
  { key: "flags", href: "/admin/flags", Icon: Flag, tone: "rose" },
];

/**
 * The festival's two screens. The register itself is a tab of the course
 * attendance tool and stays listed there; these two are the ones with no other
 * door into them.
 *
 * Two scopes rather than one, and this is the split the whole scope system
 * exists for: the person on the gate gets `scan` and sees the door only, while
 * the dashboard — every registrant's name, phone and payment — stays behind
 * `registrations`.
 */
const GITA_LINKS = [
  {
    key: "dashboard",
    href: "/admin/registrations/gita/overview",
    Icon: LineChart,
    scope: "registrations",
  },
  { key: "scan", href: "/admin/registrations/scan", Icon: ScanLine, scope: "scan" },
];

export default async function AdminHomePage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin");

  await redirectSignedOut(locale);
  /* The signed-in person, then what they may reach — this page has to draw a
     volunteer their one card without first deciding which card that is. */
  const user = clerkConfigured ? await getSignedInUser() : null;
  const scopes = scopesOf(user);
  const master = isMasterAdmin(user);
  if (!scopes.length) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center">
        <Panel className="p-10 text-muted-foreground">
          {clerkConfigured
            ? "Admins only."
            : "Add Clerk keys and set your user's publicMetadata.role to \"admin\"."}
        </Panel>
      </div>
    );
  }

  /* Named from the catalog rather than the message file, so renaming next
     year's festival in one JSON renames this card with it. */
  const festival = getFestival();
  const festivalTitle = festival.title[locale] || festival.title.en;

  /* Only the cards this person can actually open. A tile that answers
     "Admins only." is worse than no tile: the volunteer taps it, reads a
     refusal, and asks whether their access is broken.

     /admin/access is not in `SECTIONS` because it is not a scope — it is the
     master admin's alone, and handing it out is how a volunteer would promote
     themselves. */
  const sections = SECTIONS.filter(({ key }) => scopes.includes(key));
  const gitaLinks = GITA_LINKS.filter(({ scope }) => scopes.includes(scope));
  const cards = master
    ? [...sections, { key: "access", href: "/admin/access", Icon: UserCog, tone: "cyan" }]
    : sections;

  return (
    <div className="mx-auto max-w-3xl px-5 py-14 md:px-10 md:py-20">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-muted-foreground">{t("subtitle")}</p>

      {/* The festival, in amber — the one card that holds other cards, because
          the dashboard and the door are two halves of the same job and belong
          under one heading rather than loose in the grid below. Hidden whole
          when neither half is this person's to open. */}
      {gitaLinks.length > 0 && (
      <Panel className="mt-8 border-amber-500/30 bg-amber-500/[0.05] p-6 dark:bg-amber-500/[0.07] md:p-7">
        <div className="flex items-start gap-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-400">
              {t("nav_gita_kicker")}
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
              {festivalTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {t("nav_gita_hint")}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {gitaLinks.map(({ key, href, Icon }) => (
            <Link key={key} href={href} className="group">
              <div className="flex h-full items-start gap-3 rounded-xl border border-amber-500/25 bg-card p-4 transition-colors group-hover:border-amber-500/55">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-500/12 text-amber-700 dark:text-amber-300">
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-semibold text-foreground">
                    {t(`nav_gita_${key}`)}
                    <ArrowRight
                      className="size-4 opacity-0 transition-opacity group-hover:opacity-60 rtl:rotate-180"
                      aria-hidden="true"
                    />
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                    {t(`nav_gita_${key}_hint`)}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Panel>
      )}

      {cards.length > 0 && (
      <h2 className="mt-10 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {gitaLinks.length > 0 ? t("nav_everything_else") : t("nav_your_access")}
      </h2>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {cards.map(({ key, href, Icon, tone }) => {
          const colours = TONES[tone];
          return (
            <Link key={key} href={href} className="group">
              <Panel className={`h-full p-6 transition-colors ${colours.hover}`}>
                <span
                  className={`grid size-10 place-items-center rounded-xl ${colours.tile}`}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <p className="mt-4 flex items-center gap-1.5 font-semibold text-foreground">
                  {t(`nav_${key}`)}
                  <ArrowRight
                    className="size-4 opacity-0 transition-opacity group-hover:opacity-60 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t(`nav_${key}_hint`)}
                </p>
              </Panel>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
