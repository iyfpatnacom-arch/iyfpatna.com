import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { YATRA_ENABLED, YATRA_URL, yatraIsExternal } from "@/lib/site-config";
import { Link } from "@/i18n/navigation";
import { Eyebrow } from "@/components/site/Ornaments";

/**
 * Vrindavan Yatra callout.
 *
 * The yatra runs as its own deployment with its own payment gateway, so this
 * links out by absolute URL. If it is ever folded in as a route on this site,
 * `YATRA_URL` becomes a path and this renders an internal link instead —
 * nothing else here changes.
 *
 * Renders nothing while `YATRA_ENABLED` is off. The guard lives here rather
 * than at the call site so the section can never be reinstated on a page
 * without the flag coming with it.
 */
export function YatraCallout() {
  const t = useTranslations("home");

  if (!YATRA_ENABLED) return null;

  const label = (
    <>
      {t("yatra_cta")}
      {yatraIsExternal && (
        <ArrowUpRight className="size-4" aria-hidden="true" />
      )}
    </>
  );

  return (
    <section className="border-b border-border/70 bg-muted/25">
      {/* Tighter than the sections around it, and that is the point. This
          band, the pill on the hero photograph and the promo modal are three
          surfaces for one offer on one page; the two join offers above it are
          the page's own. Shorter vertical rhythm ranks it without removing
          it. */}
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
        <div className="flex flex-col gap-6 rounded-2xl border border-primary/25 bg-card p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <Eyebrow>{t("yatra_eyebrow")}</Eyebrow>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              {t("yatra_title")}
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              {t("yatra_body")}
            </p>
          </div>

          <Button
            size="lg"
            animatedBorder
            className="shrink-0 rounded-full px-5"
            render={
              yatraIsExternal ? (
                <a
                  href={YATRA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              ) : (
                <Link href={YATRA_URL} />
              )
            }
          >
            {label}
          </Button>
        </div>
      </div>
    </section>
  );
}
