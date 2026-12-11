import { setRequestLocale, getTranslations } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { Essentials } from "@/components/home/Essentials";
import { Pillars } from "@/components/home/Pillars";
import { Glimpses } from "@/components/home/Glimpses";
import { WhatsappJoin } from "@/components/home/WhatsappJoin";
import { YatraCallout } from "@/components/home/YatraCallout";
import { ParentOrg } from "@/components/home/ParentOrg";
import { JoinCta } from "@/components/home/JoinCta";
import { GitaPromo } from "@/components/gita/GitaPromo";
import { SectionRule } from "@/components/site/Ornaments";
import { Reveal } from "@/components/site/OrnamentMotion";
import { routing } from "@/i18n/routing";
import { ORG } from "@/lib/site-config";
import { getWhatsappGroupUrl } from "@/lib/settings";
import { getLatestDarshan } from "@/lib/darshan";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });

  return {
    title: `${ORG.name} — ${t("badge")}`,
    description: t("subtitle"),
    openGraph: {
      title: ORG.name,
      description: t("subtitle"),
      type: "website",
    },
  };
}

/**
 * Home page.
 *
 * Entirely static. The previous version read Programs and Festivals from
 * MongoDB and was `force-dynamic`, which meant the front page went down with
 * the database and could never be prerendered. This page's job is to say who
 * IYF Patna is, who it belongs to and where to find it — none of which
 * changes per request — so the live event data stays on the Programs and
 * Festivals pages, which are actually about it.
 */
export default async function HomePage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [whatsappUrl, darshan] = await Promise.all([
    getWhatsappGroupUrl(),
    getLatestDarshan(),
  ]);

  return (
    <>
      {/* The order is one reading, not a stack of sections.
          The hero says who this is; <Essentials> answers the four questions
          a first-time visitor actually arrives with; <Pillars> says what
          happens, with a way into each; <Glimpses> is the only proof on the
          page the copy cannot supply itself. Then the two offers — the
          WhatsApp group, which is the real low-friction join, and the yatra,
          which is seasonal and ranked below it — then whose organisation
          this is, then the close.

          Two of the three lotus rules are gone, by the rule <SectionRule>
          sets for itself: it divides bands of the same colour, and
          <Essentials> and <Glimpses> are now tinted, so every boundary above
          the parent-organisation section is already a change of surface. The
          one that remains is the only place two plain bands still meet. */}
      <Hero darshan={darshan} />
      <Essentials />
      <Pillars />
      <Glimpses />
      <WhatsappJoin href={whatsappUrl} />
      <YatraCallout />
      <ParentOrg />
      <Reveal>
        <SectionRule />
      </Reveal>
      <JoinCta />

      {/* The Gita Mahotsav popup, a moment after the page paints and once a
          session until the quiz day. It lives on this page rather than in the
          layout because the homepage is the only place it should interrupt
          anybody: somebody who navigated to Donate or Courses has already
          chosen what they came for. It reads the festival JSON and nothing
          else, so it costs this page none of its prerendering. */}
      <GitaPromo locale={locale} />
    </>
  );
}
