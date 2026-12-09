import { useTranslations } from "next-intl";
import { ScallopEdge, VineSpray } from "@/components/site/Ornaments";
import { Sway } from "@/components/site/OrnamentMotion";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import NextLink from "next/link";
import { Link } from "@/i18n/navigation";
import { BrandMark } from "@/components/site/BrandMark";
import { FooterSections } from "@/components/site/FooterSections";
import { DONATE_HREF } from "@/lib/donate-href";
import {
  DONATE_NAV,
  LEGAL_NAV,
  MAIN_NAV,
  MANAGEMENT_COUNCIL,
  ORG,
} from "@/lib/site-config";

/**
 * Explore, as the footer lists it: the main nav minus Home, plus Donate.
 *
 * Donate is appended here rather than added to `MAIN_NAV` because the header
 * gives it a button of its own — but a donate page that only exists behind a
 * button in the top bar is one a visitor cannot find again from the bottom of
 * a long page, which is exactly where they finish reading.
 */
const EXPLORE_NAV = [
  ...MAIN_NAV.filter((item) => item.key !== "home"),
  // Donate is the one entry that names its own language: the seva list opens
  // in Hindi from anywhere on the site (see lib/donate-href.js), so this href
  // arrives already prefixed and must not be prefixed a second time.
  { ...DONATE_NAV, href: DONATE_HREF, pinned: true },
];

function FooterLink({ href, external = false, pinned = false, children }) {
  const className =
    "inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground";

  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {children}
        <ArrowUpRight className="size-3 opacity-60" aria-hidden="true" />
      </a>
    );
  }

  /* A pinned href already carries the locale it wants; next-intl's `Link`
     would prefix the reader's on top of it. */
  if (pinned) {
    return (
      <NextLink href={href} className={className}>
        {children}
      </NextLink>
    );
  }

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

/**
 * Site footer.
 *
 * Two things here are load-bearing rather than decorative. The Temple
 * Management Council is published on every page because IYF Patna acts under
 * that council's authority and visitors should be able to see who that is;
 * and the legal documents are linked from every page because a policy that
 * can only be found from the home page is not really published.
 *
 * The bottom line restates the parent-organisation relationship in plain
 * words — the one claim about IYF Patna that must never be ambiguous.
 */
export function SiteFooter() {
  const t = useTranslations("footer");
  const tn = useTranslations("nav");

  return (
    <footer
      data-site-footer
      className="relative mt-auto overflow-hidden border-t border-border/70 bg-muted/25"
    >
      {/* Growing up out of the scalloped lip, not hanging down into it:
          rotated a half-turn so the branches reach in from the bottom
          corners. Quieter than the hero's pair at 45% — this one is behind
          five columns of links, and the links have to stay first. */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 hidden opacity-45 sm:block"
        aria-hidden="true"
      >
        <Sway
          className="absolute -bottom-10 -left-10 rotate-180"
          origin="top left"
          duration={11.5}
          amount={1.2}
        >
          <VineSpray className="size-40" />
        </Sway>
        <Sway
          className="absolute -right-10 -bottom-10 rotate-180"
          origin="top right"
          duration={12.8}
          delay={2.3}
          amount={1.2}
        >
          <VineSpray flip className="size-40" />
        </Sway>
      </div>
      {/* The lobed lip the poster's plinth and curtain tops both carry. It
          hangs off the footer's own top border, so the join between page and
          footer stops being a ruled line and becomes an edge. */}
      <ScallopEdge className="-mt-px" />

      <div className="relative mx-auto w-full max-w-6xl px-4 pt-4 pb-8 sm:px-6 sm:pt-6 sm:pb-12">
        <div className="grid md:grid-cols-12 md:gap-10">
          {/* Identity */}
          <div className="mb-5 md:col-span-4 md:mb-0">
            <BrandMark />
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:mt-4 md:max-w-xs">
              {t("about_line")}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground md:mt-4 md:max-w-xs">
              {t("founder")}
            </p>
          </div>

          <FooterSections
            sections={[
              {
                key: "explore",
                title: t("explore"),
                as: "nav",
                className: "md:col-span-2",
                content: (
                  <ul className="space-y-2.5 md:space-y-2">
                    {EXPLORE_NAV.map((item) => (
                      <li key={item.key}>
                        <FooterLink
                          href={item.href}
                          external={item.external}
                          pinned={item.pinned}
                        >
                          {tn(item.key)}
                        </FooterLink>
                      </li>
                    ))}
                  </ul>
                ),
              },
              {
                key: "legal",
                title: t("legal_heading"),
                as: "nav",
                className: "md:col-span-2",
                content: (
                  <ul className="space-y-2.5 md:space-y-2">
                    {LEGAL_NAV.map((item) => (
                      <li key={item.key}>
                        <FooterLink href={item.href}>{tn(item.key)}</FooterLink>
                      </li>
                    ))}
                  </ul>
                ),
              },
              {
                key: "contact",
                title: t("contact_heading"),
                className: "md:col-span-4",
                content: (
                  <ul className="space-y-2.5 text-sm text-muted-foreground">
                    <li className="flex gap-2">
                      <MapPin
                        className="mt-0.5 size-3.5 shrink-0 opacity-70"
                        aria-hidden="true"
                      />
                      <span className="leading-relaxed">{ORG.address}</span>
                    </li>
                    <li>
                      <a
                        href={`mailto:${ORG.email}`}
                        className="inline-flex items-center gap-2 transition-colors hover:text-foreground"
                      >
                        <Mail
                          className="size-3.5 opacity-70"
                          aria-hidden="true"
                        />
                        {ORG.email}
                      </a>
                    </li>
                    <li>
                      <a
                        href={`tel:${ORG.phone.replace(/\s+/g, "")}`}
                        className="inline-flex items-center gap-2 transition-colors hover:text-foreground"
                      >
                        <Phone
                          className="size-3.5 opacity-70"
                          aria-hidden="true"
                        />
                        {ORG.phone}
                      </a>
                    </li>
                  </ul>
                ),
              },
            ]}
          />
        </div>

        {/* Temple Management Council */}
        <section
          aria-labelledby="management-council"
          className="mt-7 border-t border-border/70 pt-6 md:mt-10 md:pt-8"
        >
          <h2
            id="management-council"
            className="text-[11px] font-semibold tracking-wider text-foreground/70 uppercase"
          >
            {t("council_heading")}
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-5 gap-y-3 md:mt-4 md:gap-x-6 md:gap-y-4 lg:grid-cols-4">
            {MANAGEMENT_COUNCIL.map((member) => (
              <li key={member.name}>
                <p className="text-sm font-medium text-foreground">
                  {member.name}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {t(`roles.${member.roleKey}`)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8 flex flex-col gap-1.5 border-t border-border/70 pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between md:mt-10 md:pt-6">
          <p>{t("operated_by")}</p>
          <p className="shrink-0">
            © {new Date().getFullYear()} {ORG.parent} · {t("rights")}
          </p>
        </div>
      </div>
    </footer>
  );
}
