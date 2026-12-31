/**
 * Who is an admin, and of what.
 *
 * Three kinds of access, in order of trust:
 *
 * - The *master* admin, named here by verified email address. The one account
 *   that may hand access out, and the only one /admin/access answers to. An
 *   email rather than a Clerk user id because ids differ between Clerk
 *   instances (dev and production are separate projects with separate users),
 *   and a master admin who exists only in production cannot test anything.
 * - *Full* admins: an id in `ADMIN_USERS`, or `publicMetadata.role === "admin"`.
 *   Every screen, as before.
 * - *Conditional* admins: `publicMetadata.scopes`, a list of the screens they
 *   may open — a festival-gate volunteer gets `["scan"]` and nothing else.
 *   They have no `role`, so every check that asks for a full admin still says
 *   no, including every screen that predates scopes.
 *
 * Plain data with no server imports, so the header can read it too to decide
 * whether to offer the "Admin" menu item. That is a convenience, not access
 * control: a Clerk user id is not a secret, and every admin page, action and
 * route re-checks on the server through `getAdminUser`.
 */

/**
 * Clerk user ids that are admins by name, on top of anyone whose
 * `publicMetadata.role` is "admin".
 *
 * The role still works and is still the way to add someone without a deploy.
 * This list is for the accounts that must never be locked out by a metadata
 * edit in the Clerk dashboard — the root account above all.
 */
export const ADMIN_USERS = {
  user_3JS1FKNNCZFUn09ulR3XBVvgGmt: "root",
  user_3JUI2TXlHrNYaqHP9g40JGtCFKn: "admin",
};

/**
 * The master admin, by email. Lowercase; compared against *verified* Clerk
 * emails only — an unverified address proves nothing, and anyone can type
 * someone else's into their own account.
 */
export const MASTER_ADMIN_EMAILS = ["gyandeeparyan.dev@gmail.com"];

/**
 * Every scope that can be granted, and the `admin` message keys that name it.
 *
 * One scope per admin screen, keyed the same as the cards on /admin so the
 * grid, the guards and the grant UI all read one list. Adding a screen means
 * adding a row here and passing its key to `getAdminUser` — a screen that
 * forgets stays full-admin-only, which is the safe way round.
 */
export const ADMIN_SCOPES = [
  { key: "scan", labelKey: "nav_gita_scan", hintKey: "nav_gita_scan_hint" },
  { key: "registrations", labelKey: "nav_registrations", hintKey: "nav_registrations_hint" },
  { key: "free_courses", labelKey: "nav_free_courses", hintKey: "nav_free_courses_hint" },
  { key: "seva", labelKey: "nav_seva", hintKey: "nav_seva_hint" },
  { key: "donations", labelKey: "nav_donations", hintKey: "nav_donations_hint" },
  { key: "marathon", labelKey: "nav_marathon", hintKey: "nav_marathon_hint" },
  { key: "coupons", labelKey: "nav_coupons", hintKey: "nav_coupons_hint" },
  { key: "darshan", labelKey: "nav_darshan", hintKey: "nav_darshan_hint" },
  { key: "checkin", labelKey: "nav_checkin", hintKey: "nav_checkin_hint" },
  { key: "settings", labelKey: "nav_settings", hintKey: "nav_settings_hint" },
  { key: "flags", labelKey: "nav_flags", hintKey: "nav_flags_hint" },
];

export const ADMIN_SCOPE_KEYS = ADMIN_SCOPES.map((scope) => scope.key);

export function isAllowlistedAdmin(userId) {
  return Boolean(userId) && Object.hasOwn(ADMIN_USERS, userId);
}

/**
 * Verified email addresses on a Clerk user, from the array both the backend
 * and the browser SDK expose — `primaryEmailAddress` is a getter and does not
 * survive the trip to a client component.
 */
function verifiedEmails(user) {
  return (user?.emailAddresses || [])
    .filter((entry) => entry?.verification?.status === "verified")
    .map((entry) => String(entry?.emailAddress || "").trim().toLowerCase())
    .filter(Boolean);
}

export function isMasterAdmin(user) {
  if (!user) return false;
  if (ADMIN_USERS[user.id] === "root") return true;
  return verifiedEmails(user).some((email) => MASTER_ADMIN_EMAILS.includes(email));
}

/** Access to everything, the way admins worked before scopes existed. */
export function isFullAdmin(user) {
  if (!user) return false;
  return (
    isMasterAdmin(user) ||
    isAllowlistedAdmin(user.id) ||
    user.publicMetadata?.role === "admin"
  );
}

/** Only what was explicitly granted — unknown scope names are dropped. */
export function grantedScopes(user) {
  const raw = user?.publicMetadata?.scopes;
  if (!Array.isArray(raw)) return [];
  return ADMIN_SCOPE_KEYS.filter((key) => raw.includes(key));
}

/** What this user can actually reach: everything, or their grant. */
export function scopesOf(user) {
  if (!user) return [];
  return isFullAdmin(user) ? ADMIN_SCOPE_KEYS : grantedScopes(user);
}

/**
 * The one permission test. A null `scope` asks for a full admin, so a caller
 * that names no scope can never be satisfied by a grant.
 */
export function hasScope(user, scope) {
  if (!user) return false;
  if (isFullAdmin(user)) return true;
  return Boolean(scope) && grantedScopes(user).includes(scope);
}
