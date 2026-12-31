import {
  Instrument_Sans,
  Mukta,
  Instrument_Serif,
  Fraunces,
  Kaushan_Script,
} from "next/font/google";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import { clerkConfigured } from "@/lib/auth-config";
import { routing } from "@/i18n/routing";
import { ORG } from "@/lib/site-config";
import { META_DOMAIN_VERIFICATION } from "@/lib/analytics/meta";
import { getWhatsappGroupUrl } from "@/lib/settings";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { AppDock } from "@/components/site/AppDock";
import { WhatsappFab } from "@/components/site/WhatsappFab";
import { YatraPromoModal } from "@/components/site/YatraPromoModal";
import {
  MetaPixel,
  PostHogIdentify,
} from "@/components/analytics/MetaPixel";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { PageTransition } from "@/components/PageTransition";
import { PwaInstallGate } from "@/components/pwa/PwaInstallGate";
import "../globals.css";

// The site's text face. Plus Jakarta Sans was here and is one of the handful
// of grotesques now so widely deployed that it reads as a default rather than
// a choice; Instrument Sans is the sibling of the Instrument Serif already
// loaded below, so the two share proportions and the display lines stop
// looking borrowed. Variable 400-700, which covers every weight used on the
// site (nothing here asks for 800). Latin only, as Jakarta was: Devanagari
// comes from Mukta, which `[lang="hi"]` puts in front of this in globals.css.
const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
});

const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

// Display face for the editorial lines in the hero and section headers.
// Instrument Serif ships a single weight; the italic is the expressive one.
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

// The display face on the course landing pages, where the editorial lines run
// far larger than anywhere else on the site and Instrument Serif's high
// contrast turned thin. Fraunces is variable on four axes, and the three named
// here are the reason it is worth a second display font: `opsz` is what stops
// it looking spindly at 3rem, while SOFT and WONK are the warmth. Asking for
// them explicitly matters — Google's API serves only the weight axis unless
// the other axes are named, and `font-variation-settings` for an axis that was
// never downloaded is silently ignored.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
});

// The brush script the Gita festival signs its two names in, and the only
// place on the site that uses it. It ships a single weight and no Devanagari
// — both facts are handled by `.kaushan-script` in globals.css, which stacks
// Mukta behind it for Hindi.
const kaushan = Kaushan_Script({
  variable: "--font-kaushan",
  subsets: ["latin"],
  weight: "400",
});

export const metadata = {
  title: {
    default: "ISKCON Youth Forum Patna — the youth wing of ISKCON Patna",
    template: "%s · IYF Patna",
  },
  description:
    "ISKCON Youth Forum Patna is the youth wing of ISKCON Patna — a community of students and young professionals practising bhakti-yoga through kirtan, Bhagavad Gita study, seva and festivals.",
  metadataBase: new URL(ORG.siteUrl),
  manifest: "/manifest.webmanifest",
  /*
   * Meta's proof that iyfpatna.in belongs to the temple's Business Manager,
   * without which the pixel cannot be used in a campaign.
   *
   * It lives in the layout's `metadata` rather than in a page, and rather than
   * being appended by the pixel script, because Meta's crawler reads the HTML
   * as served and rejects a tag that JavaScript put there. The Metadata API
   * renders it server-side into <head> on every route under this layout, home
   * page included, so it also survives someone verifying a different page
   * later. Page-level `generateMetadata` merges field by field and none of
   * them set `verification`, so nothing overrides this.
   */
  verification: {
    other: { "facebook-domain-verification": META_DOMAIN_VERIFICATION },
  },
};

export const viewport = {
  // `cover` is what makes `env(safe-area-inset-*)` report real values on iOS.
  // Without it the bottom dock reads an inset of 0 and sits under the home
  // indicator instead of above it.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdfcfa" },
    { media: "(prefers-color-scheme: dark)", color: "#100a06" },
  ],
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * Clerk's sign-in and sign-up surfaces, dressed as the rest of the site.
 *
 * The shadcn theme alone renders them nearly see-through in dark mode — it
 * maps its card onto `--card`, which here is a translucent token meant to sit
 * *on* the page, not float above it. `--clerk-surface` (see globals.css) swaps
 * in the solid popover colour, which is what the rest of the site's panels do
 * too: a border and a fill, no frosting.
 *
 * Hoisted to a module constant rather than written inline: an object literal
 * in JSX is a new reference on every render, and this one crosses to the
 * client on each pass.
 */
const CLERK_APPEARANCE = {
  theme: shadcn,
  variables: {
    colorBackground: "var(--clerk-surface)",
  },
  elements: {
    // The theme's own classes are repeated so this reads the same whether
    // Clerk merges element strings or replaces them.
    cardBox:
      "shadow-sm border data-[elevation=flush]:shadow-none data-[elevation=flush]:border-0",
    popoverBox: "shadow-sm border",
    // The footer ("Already have an account?", "Secured by Clerk") paints
    // Clerk's own translucent gradient rather than colorBackground, so on the
    // dark glass it reads far more see-through than the form above it. Pin it
    // to the same surface; `!` beats Clerk's emotion styles.
    footer: "bg-none! bg-(--clerk-surface)!",
  },
};

export default async function LocaleLayout({ children, params }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  // Resolved once here and handed to both places that link to the group. It
  // is a cached data read, not a per-request query, so the pages under this
  // layout stay prerendered — and it falls back to the constant in
  // site-config if the database has nothing stored or nothing to say.
  const whatsappUrl = await getWhatsappGroupUrl();

  const content = (
    <NextIntlClientProvider>
      <TooltipProvider>
        {/* The whole screen, as one box, so a sheet can push it back: see
            `[data-app-shell]` in globals.css. It reproduces what <body> did
            for these children before — a flex column that fills the page —
            and exists only so there is something to scale. Sheets and toasts
            portal to <body> and therefore sit outside it, which is the point:
            the page recedes, the sheet does not. */}
        <div data-app-shell className="flex flex-1 flex-col">
        <SiteHeader
          clerkConfigured={clerkConfigured}
          whatsappUrl={whatsappUrl}
        />
        {/* The dock is fixed over the page on phones, so the padding that
            keeps it from covering content has to clear the footer too — it
            sits on the wrapper, not on <main>. */}
        <div className="flex flex-1 flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
          <main className="flex-1">
            <PageTransition>{children}</PageTransition>
          </main>
          <SiteFooter />
        </div>
        <AppDock clerkConfigured={clerkConfigured} />
        <WhatsappFab href={whatsappUrl} />
        <PwaInstallGate />
        <YatraPromoModal />
        <Toaster position="top-center" />
        </div>
      </TooltipProvider>
    </NextIntlClientProvider>
  );

  return (
    <html
      lang={locale}
      className={`${instrumentSans.variable} ${mukta.variable} ${instrumentSerif.variable} ${fraunces.variable} ${kaushan.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        {/* Theme wraps Clerk, not the other way round, so the light/dark
            switch works signed out and even without Clerk keys. */}
        <ThemeProvider>
          {clerkConfigured ? (
            <ClerkProvider appearance={CLERK_APPEARANCE}>
              <PostHogIdentify />
              {content}
            </ClerkProvider>
          ) : (
            content
          )}
        </ThemeProvider>
        {/* Outside ThemeProvider and Clerk: the pixel depends on neither, and
            a layout this high up is the one place a client-side route change
            can be noticed without the listener being remounted by it. */}
        <MetaPixel />
      </body>
    </html>
  );
}
