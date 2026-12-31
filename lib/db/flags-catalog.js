/**
 * Every feature flag this codebase knows about, with the value a database that
 * has never seen it should start life at.
 *
 * Its own module, with no imports, because three places need it and they can
 * reach nothing in common otherwise: the seed (run with bare node, so it uses
 * relative imports and cannot touch `@/` aliases), `lib/flags.js` (which the
 * app imports by alias), and /admin/flags, which lists the declared flags
 * rather than only the stored ones — so a flag that has shipped in code but
 * not yet been planted still has a switch, and flipping it writes the row.
 *
 * `enabled` here is only the starting value. Once a flag exists in the
 * database that document is the authority and nothing in this file overrides
 * it, which is the point of a kill switch that an admin can reach.
 */
export const FLAGS = [
  { key: "whatsapp_notifications", enabled: false, temporary: true, meta: { provider: "aisensy", note: "Off until a WhatsApp provider is chosen." } },
  { key: "sms_notifications", enabled: false, temporary: true, meta: { note: "Off until an SMS provider is chosen." } },
  { key: "payment_gateway", enabled: false, temporary: true, meta: { note: "Off until payments are needed." } },
  { key: "home.showLiveEventBanner", enabled: false, temporary: false, meta: { note: "Kill switch for the live event banner on Home." } },
  { key: "playground.japa_counter", enabled: true, temporary: true, meta: { note: "Japa Counter is built and demoable." } },
  { key: "playground.kirtan_library", enabled: false, temporary: true, meta: { note: "Off until real kirtan recordings are uploaded." } },
  { key: "playground.gita_quiz", enabled: true, temporary: true, meta: { note: "Gita Quiz is built and demoable." } },
  { key: "playground.spiritual_calendar", enabled: false, temporary: true, meta: { note: "Off — needs a verified Vaishnava panchang data source." } },
  { key: "registrations.programsOpen", enabled: true, temporary: false, meta: { note: "Kill switch for all Program/Course registrations." } },
  { key: "donations.open", enabled: true, temporary: false, meta: { note: "Kill switch for on-site donations." } },
  { key: "donations.nitya_test_tier", enabled: false, temporary: true, meta: { note: "Shows the \u20b91/month test pledge on /donate/nitya-seva. A mandate cannot be simulated, so this is the only way to exercise the real authorisation, webhook and receipt. Off except during a test run." } },
  { key: "seva.registrationsOpen", enabled: true, temporary: false, meta: { note: "Kill switch for the Seva Talent Hunt intake on /join-seva. Off when the coordinators stop taking names." } },
  { key: "marathon.open", enabled: true, temporary: false, meta: { note: "Kill switch for recording Gita Marathon sales. Off while the day's accounts are settled, or after the last day." } },
  { key: "marathon.registration_open", enabled: true, temporary: false, meta: { note: "Kill switch for new Gita Marathon volunteer registrations." } },
  { key: "maintenance_mode", enabled: false, temporary: false, meta: { note: "Site-wide maintenance kill switch." } },
  { key: "admin.attendanceEditingEnabled", enabled: true, temporary: false, meta: { note: "Kill switch for admin attendance editing." } },
  { key: "dashboard.enabled", enabled: true, temporary: true, meta: { note: "On for local dev/demo." } },
  { key: "i18n.englishEnabled", enabled: true, temporary: true, meta: { note: "Both hi/en are built, so on." } },
  { key: "pwa.installPromptEnabled", enabled: true, temporary: true, meta: { note: "On for local dev/demo." } },
];
