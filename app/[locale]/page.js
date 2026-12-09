import { setRequestLocale, getTranslations } from "next-intl/server";
import { Hero } from "@/components/home/Hero";
import { Pillars } from "@/components/home/Pillars";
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
      <Hero darshan={darshan} />
      <Reveal>
        <SectionRule />
      </Reveal>
      <Pillars />
      <Reveal>
        <SectionRule />
      </Reveal>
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
