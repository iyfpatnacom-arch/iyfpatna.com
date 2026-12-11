import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { IkImage } from "@/components/media/IkImage";
import { Button } from "@/components/ui/button";
import { Eyebrow } from "@/components/site/Ornaments";
import { GALLERY_IMAGES } from "@/lib/site-config";
import { cn } from "@/lib/utils";

/**
 * Five photographs, and the one claim on this page that the copy cannot make
 * for itself: that people turn up.
 *
 * The hero's single picture says a group exists; a set says it keeps
 * happening. Everything above this point is the forum describing itself, so
 * this sits between the description and the two join offers below it.
 *
 * The photographs carry `alt=""` and the heading carries the meaning. That is
 * the honest reading of them rather than a shortcut: `GALLERY_IMAGES` stores
 * no captions, so there is no per-photograph description to render, and five
 * repetitions of one generic sentence is worse for a screen reader than one
 * heading that says what the set is. If captions are ever added to that list,
 * they belong here as real alt text and this comment should go.
 *
 * A static mosaic rather than a carousel: every tile is visible at once with
 * no controls to make keyboard-reachable, no rotation to pause, and no motion
 * to suppress. The aspect ratios are fixed and the four small tiles are lazy,
 * so the band costs the page no layout shift.
 */

const SHOWN = GALLERY_IMAGES.slice(0, 5);

export function Glimpses() {
  const t = useTranslations("home");

  if (SHOWN.length < 5) return null;

  return (
    <section className="border-y border-border/70 bg-muted/25">
      <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <Eyebrow>{t("glimpses_eyebrow")}</Eyebrow>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
              {t("glimpses_title")}
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
              {t("glimpses_subtitle")}
            </p>
          </div>
          {/* 44px on a phone, where this is the band's only target, and the
              site's own `lg` height from `sm` up. <Button> already carries
              `group/button`, so the arrow hangs off that rather than a second
              unnamed group. */}
          <Button
            size="lg"
            variant="outline"
            className="h-11 shrink-0 self-start rounded-full px-5 text-[15px] sm:h-9 sm:self-auto sm:px-4 sm:text-sm"
            render={<Link href="/gallery" />}
          >
            {t("glimpses_cta")}
            <ArrowRight
              className="transition-transform group-hover/button:translate-x-0.5"
              aria-hidden="true"
            />
          </Button>
        </div>

        {/* Two columns on a phone, four from `lg`. The first photograph spans
            two of each, so the small tiles set the row height off their own
            square and the mosaic resolves to the same shape at both widths:
            one large square, four quarter-size ones. */}
        <ul className="mt-9 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {SHOWN.map((image, index) => (
            <li
              key={image.src}
              className={cn(
                "overflow-hidden rounded-xl border border-border bg-muted",
                index === 0 && "col-span-2 row-span-2",
              )}
            >
              <IkImage
                src={image.src}
                alt=""
                width={image.width}
                height={image.height}
                sizes={
                  index === 0
                    ? "(min-width: 1024px) 50vw, 100vw"
                    : "(min-width: 1024px) 25vw, 50vw"
                }
                loading="lazy"
                className="aspect-square h-full w-full object-cover"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
