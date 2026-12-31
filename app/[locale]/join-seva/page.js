import { setRequestLocale, getTranslations } from "next-intl/server";
import { HandHeart, Phone } from "lucide-react";
import { SevaForm } from "@/components/seva/SevaForm";
import { Lotus, ScallopEdge, VineSpray } from "@/components/site/Ornaments";
import { ORG } from "@/lib/site-config";
import { getFlag } from "@/lib/flags";

/**
 * /join-seva — the volunteer intake behind the printed QR code.
 *
 * A route of its own rather than a section on /about or a modal, because the
 * QR code on a poster has to resolve to something, and a deep link into a
 * page that also has to be scrolled is a worse answer than a page that is the
 * form. Solid background, no scrim, nothing above the fold but the ask and
 * the first field — this is opened in a temple courtyard on a mid-range
 * Android with one hand.
 *
 * Unprefixed `/join-seva` resolves to Hindi (see proxy.js), for the same
 * reason /donate does: the phones are sold set to English and the readers
 * are not.
 *
 * Dynamic because `open` comes from the admin flag.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "seva" });
  return {
    title: t("meta_title"),
    description: t("meta_description"),
  };
}

export default async function JoinSevaPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("seva");

  const open = await getFlag("seva.registrationsOpen", true);
  const helpline = ORG.phone;

  return (
    <main className="mx-auto w-full max-w-xl px-5 pt-6 pb-20 sm:px-6">
      {/* The poster this page is printed beside is gold, pink and loud; a
          plain white form under a gold QR code reads as the wrong website.
          The colour is spent here, at the top, and the fields below stay
          quiet — a form is filled in, not admired. */}
      <header className="relative -mx-5 overflow-hidden border-b border-brand-gold/25 bg-linear-to-br from-brand-gold/25 via-blossom/15 to-brand-purple/15 px-5 pt-9 pb-12 sm:-mx-6 sm:rounded-3xl sm:border sm:px-7 dark:from-brand-gold/15 dark:via-blossom/10 dark:to-brand-purple/15">
        <VineSpray className="pointer-events-none absolute -top-2 -right-6 w-32 text-brand-gold/25" />

        <span className="relative inline-flex items-center gap-2 rounded-full border border-brand-gold/40 bg-background/70 px-3 py-1 text-xs font-medium text-brand-gold-deep backdrop-blur-sm dark:text-brand-gold-light">
          <HandHeart className="size-3.5" aria-hidden="true" />
          {t("eyebrow")}
        </span>

        <span aria-hidden="true" className="relative mt-4 inline-flex">
          <Lotus className="size-7" />
        </span>

        <h1 className="fraunces-display relative mt-2 text-3xl leading-[1.15] tracking-tight text-foreground sm:text-4xl">
          {t("title")}
        </h1>
        <p className="relative mt-1.5 text-sm font-medium text-brand-gold-deep dark:text-brand-gold-light">
          {t("tagline")}
        </p>
        <p className="relative mt-3 text-[15px] leading-relaxed text-muted-foreground">
          {t("intro")}
        </p>

        <ScallopEdge
          patternId="seva-hero-scallop"
          className="absolute inset-x-0 bottom-0 text-brand-gold/30"
        />
      </header>

      {open ? (
        <SevaForm />
      ) : (
        <p className="mt-7 rounded-2xl border border-border bg-card px-5 py-8 text-center text-sm text-muted-foreground">
          {t("closed")}
        </p>
      )}

      <p className="mt-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Phone className="size-4" aria-hidden="true" />
        <a href={`tel:${helpline.replace(/\s/g, "")}`} className="hover:text-foreground">
          {helpline}
        </a>
      </p>
    </main>
  );
}
