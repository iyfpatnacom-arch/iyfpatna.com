import * as Sentry from "@sentry/nextjs";

// Sentry runs alongside the existing PostHog error tracking; it stays dormant
// until NEXT_PUBLIC_SENTRY_DSN is set, so no env means no behaviour change.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    // Every trace locally so verification always has one; 10% in production
    // because the VPS is CPU-starved and most traffic is uncached page loads.
    tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
  });
}
