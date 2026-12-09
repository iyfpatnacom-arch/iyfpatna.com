import { useTranslations } from "next-intl";
import { BookOpen, HandHeart, Music2, Route } from "lucide-react";

/**
 * The four things IYF Patna actually does, stated plainly.
 *
 * Static content on purpose: this is the site's description of itself, not
 * event data, so it does not belong in the database and should never be one
 * failed query away from disappearing.
 */
const PILLARS = [
  { key: "kirtan", Icon: Music2 },
  { key: "gita", Icon: BookOpen },
  { key: "seva", Icon: HandHeart },
  { key: "yatra", Icon: Route },
];

export function Pillars() {
  const t = useTranslations("home");

  return (
    <section>
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("pillars_title")}
        </h2>
        <p className="mt-2 text-muted-foreground">{t("pillars_subtitle")}</p>

        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map(({ key, Icon }) => (
            <li
              key={key}
              className="rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
            >
              {/* Icon beside the heading, in the heading's own line, rather
                  than in a tinted square stacked above it. The square was
                  decoration standing in for hierarchy: it pushed the title
                  down the card and gave each of the four an identical lid.
                  Set on the line, the icon reads as a mark against the name
                  it belongs to and the title starts at the top of the card,
                  where the eye arrives. */}
              <div className="flex items-baseline gap-2.5">
                <Icon
                  className="size-[1.1rem] shrink-0 translate-y-0.5 text-primary"
                  aria-hidden="true"
                />
                <h3 className="font-semibold tracking-tight">
                  {t(`pillar_${key}_title`)}
                </h3>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                {t(`pillar_${key}_body`)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
