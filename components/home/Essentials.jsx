import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";

/**
 * The four questions a first-time visitor actually arrives with — who are
 * you, when do you meet, where are you, what does it cost — answered in one
 * band directly under the hero.
 *
 * This is the page's proof section, and it deliberately carries no numbers.
 * The honest version of social proof for a group this size is not a member
 * count nobody has verified; it is the four facts that tell somebody whether
 * they can turn up on Sunday. Each one links to the page that holds the
 * authoritative version of it, so a claim made here in editable copy can
 * always be checked one tap away.
 *
 * Typographic rather than iconographic on purpose. <Pillars> below is already
 * a grid of icon-and-heading cards; repeating that form here would make the
 * top of the page read as the same section twice. A left rule per fact is the
 * same mark the hero already puts beside its parent-organisation line.
 */

const FACTS = [
  { key: "who", href: "/about" },
  { key: "when", href: "/schedule" },
  { key: "where", href: "/campus" },
  { key: "cost", href: "/programs" },
];

export function Essentials() {
  const t = useTranslations("home.essentials");

  return (
    <section
      aria-labelledby="home-essentials"
      className="border-y border-border/70 bg-muted/25"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <h2 id="home-essentials" className="sr-only">
          {t("title")}
        </h2>
        <ul className="grid gap-5 py-8 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-7 lg:grid-cols-4 lg:py-10">
          {FACTS.map(({ key, href }) => (
            <li key={key}>
              <Link
                href={href}
                className="group block rounded-md border-l-2 border-primary/25 py-1 pl-4 transition-colors hover:border-primary/70 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span className="block text-[11px] font-medium tracking-[0.16em] text-muted-foreground uppercase">
                  {t(`${key}_label`)}
                </span>
                <span className="mt-1.5 flex items-center gap-1 font-semibold tracking-tight text-pretty">
                  {t(`${key}_value`)}
                  {/* Always in the layout, so the line never reflows on
                      hover; only its opacity moves. */}
                  <ChevronRight
                    className="size-3.5 shrink-0 text-primary opacity-0 transition-[opacity,transform] group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100"
                    aria-hidden="true"
                  />
                </span>
                <span className="mt-1 block text-[13px] leading-relaxed text-pretty text-muted-foreground">
                  {t(`${key}_note`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
