import { useTranslations } from "next-intl";
import { Clock, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ORG } from "@/lib/site-config";
import { FloralSprig } from "@/components/site/Ornaments";

/** Google Maps search for the temple, built from the one address constant. */
const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  ORG.address
)}`;

export function JoinCta() {
  const t = useTranslations("home");

  return (
    <section>
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center sm:px-10">
          <FloralSprig className="mb-5" />
          <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {t("join_title")}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            {t("join_body")}
          </p>
          {/* The two things somebody who has decided to come still needs,
              set as facts rather than as another paragraph. The address is
              here as well as in <ParentOrg> above on purpose: this is the
              close, and a close that makes an invitation without saying
              where sends the reader back up the page. */}
          <dl className="mx-auto mt-7 flex max-w-xl flex-col items-center gap-3 text-sm sm:flex-row sm:justify-center sm:gap-8">
            {/* `dl > div > (dt, dd)` is the only grouping the spec allows, so
                the icon is a sibling of the pair rather than wrapping it, and
                the visually-hidden `dt` is out of flow and does not take a
                place on the line. */}
            <div className="flex items-start gap-2 text-left">
              <Clock
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <dt className="sr-only">{t("essentials.when_label")}</dt>
              <dd className="font-medium">{t("essentials.when_value")}</dd>
            </div>
            <div className="flex items-start gap-2 text-left">
              <MapPin
                className="mt-0.5 size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <dt className="sr-only">{t("essentials.where_label")}</dt>
              <dd className="leading-relaxed text-muted-foreground">
                {ORG.address}
              </dd>
            </div>
          </dl>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button
              size="lg"
              animatedBorder
              className="h-11 w-full rounded-full px-5 text-[15px] sm:w-auto"
              render={
                <a href={mapsHref} target="_blank" rel="noopener noreferrer" />
              }
            >
              <MapPin className="size-4" aria-hidden="true" />
              {t("join_cta")}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-11 w-full rounded-full px-5 text-[15px] sm:w-auto"
              render={<Link href="/schedule" />}
            >
              {t("join_secondary")}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
