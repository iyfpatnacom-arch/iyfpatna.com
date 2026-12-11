import { useTranslations } from "next-intl";
import { ArrowUpRight, BookOpen, HandHeart, Music2, Route } from "lucide-react";
import { Link } from "@/i18n/navigation";

/**
 * The four things IYF Patna actually does, stated plainly.
 *
 * Static content on purpose: this is the site's description of itself, not
 * event data, so it does not belong in the database and should never be one
 * failed query away from disappearing.
 */
/* Each of the four is a real section of the site, so each card is the link
   into it rather than a description of something the visitor then has to go
   and find in the navigation. The whole card is the target — four large,
   clearly bounded tap areas rather than four small text links. */
const PILLARS = [
  { key: "kirtan", Icon: Music2, href: "/programs" },
  { key: "gita", Icon: BookOpen, href: "/courses" },
  { key: "seva", Icon: HandHeart, href: "/donate" },
  { key: "yatra", Icon: Route, href: "/festivals" },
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
          {PILLARS.map(({ key, Icon, href }) => (
            <li key={key}>
              <Link
                href={href}
                className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 transition-[border-color,box-shadow,transform] hover:border-primary/40 hover:shadow-[0_10px_30px_-22px_var(--glass-shadow)] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-px"
              >
                {/* Icon beside the heading, in the heading's own line,
                    rather than in a tinted square stacked above it. The
                    square was decoration standing in for hierarchy: it
                    pushed the title down the card and gave each of the four
                    an identical lid. Set on the line, the icon reads as a
                    mark against the name it belongs to and the title starts
                    at the top of the card, where the eye arrives. */}
                <div className="flex items-baseline gap-2.5">
                  <Icon
                    className="size-[1.1rem] shrink-0 translate-y-0.5 text-primary"
                    aria-hidden="true"
                  />
                  <h3 className="font-semibold tracking-tight">
                    {t(`pillar_${key}_title`)}
                  </h3>
                  {/* Last on the line and pushed to the end, so it reads as
                      the card's own affordance rather than as part of the
                      name. In the layout at rest, not conjured on hover:
                      a mark that appears from nothing moves the heading. */}
                  <ArrowUpRight
                    className="ml-auto size-4 shrink-0 translate-y-0.5 text-muted-foreground transition-[color,transform] group-hover:-translate-y-px group-hover:text-primary"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  {t(`pillar_${key}_body`)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
