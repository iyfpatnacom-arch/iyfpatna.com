import createNextIntlPlugin from "next-intl/plugin";
import withSerwistInit from "@serwist/next";
import { withPostHogConfig } from "@posthog/nextjs-config";
import { withSentryConfig } from "@sentry/nextjs/config";

const withNextIntl = createNextIntlPlugin("./i18n/request.js");

// PWA is off. @serwist/next only hooks webpack, and Next 16 builds with
// Turbopack, so the service worker was never generated and /sw.js 404'd in
// production. To re-enable: restore app/sw.js (see git history), drop the
// SerwistProvider back into app/[locale]/layout.js, flip `disable` back to
// `process.env.NODE_ENV === "development"`, and build with a Turbopack-aware
// setup (@serwist/turbopack) or `next build --webpack`.
const withSerwist = withSerwistInit({
  swSrc: "app/sw.js",
  swDest: "public/sw.js",
  disable: true,
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ships a self-contained server bundle so the VPS never has to run
  // `npm ci` or `next build` — the host is CPU-starved and both time out.
  output: "standalone",
  // mongodb-memory-server is a local-dev-only dependency that shells out to a
  // downloaded mongod binary; keep it out of the server bundle entirely.
  serverExternalPackages: ["mongodb-memory-server"],
  experimental: {
    // The daily darshan upload goes through a server action. The form
    // shrinks photos in the browser first, so this is headroom for a browser
    // that can't; it must stay above MAX_BYTES in admin/darshan/actions.js.
    serverActions: { bodySizeLimit: "9mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

const config = withPostHogConfig(withSerwist(withNextIntl(nextConfig)), {
  personalApiKey: process.env.POSTHOG_API_KEY ?? "",
  projectId: process.env.POSTHOG_PROJECT_ID,
  host: process.env.POSTHOG_HOST,
  sourcemaps: {
    enabled: Boolean(
      process.env.POSTHOG_API_KEY && process.env.POSTHOG_PROJECT_ID,
    ),
    deleteAfterUpload: true,
  },
});

// Sentry wraps outermost so PostHog's sourcemap upload runs first. Sentry
// uploads nothing unless SENTRY_AUTH_TOKEN is set.
// shortcut: Sentry source-map upload is untested — PostHog's uploader has
// deleteAfterUpload: true, so Sentry may find the maps already gone. Upgrade
// when SENTRY_AUTH_TOKEN is set in CI: check a production stack trace is
// readable, and if not, set PostHog's deleteAfterUpload to false.
export default withSentryConfig(config, {
  org: "iyfpatna",
  project: "iyfpatna-com",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
});
