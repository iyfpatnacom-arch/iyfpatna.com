import {
  ADMIN_SCOPE_KEYS,
  ADMIN_USERS,
  grantedScopes,
  isAllowlistedAdmin,
  isFullAdmin,
  isMasterAdmin,
} from "@/lib/admin-users";

/**
 * Reading and writing who may open which admin screen.
 *
 * Access lives in Clerk's `publicMetadata` — `role: "admin"` for the full
 * thing, `scopes: [...]` for a conditional admin — and nowhere else. One
 * store, so nothing can drift: the session already carries metadata to the
 * browser, which is why the header can grey out the Admin menu item without a
 * round trip, and why revoking here takes effect on the volunteer's next
 * request rather than whenever two tables are next reconciled.
 *
 * The cost of that choice is this file's one awkward function: Clerk cannot
 * filter a user list by metadata, so finding today's admins means reading
 * accounts and keeping the ones that are. See `listAdminAccounts`.
 */

/** Clerk's own ceiling on one page of users. */
const PAGE_SIZE = 500;

/**
 * shortcut: the roster scan stops after 2000 accounts, so an admin created
 * later than that is missing from the list (their access still works — the
 * guards read their metadata, not this list). Keep a roster collection in
 * Mongo, written by `setAccountScopes`, when sign-ups pass this.
 */
const MAX_PAGES = 4;

async function users() {
  const { clerkClient } = await import("@clerk/nextjs/server");
  return (await clerkClient()).users;
}

/**
 * One account as the grant screen shows it — plain data, because it crosses
 * into a client component.
 *
 * `locked` is the rows the UI must not offer to edit: the master admin, and
 * the ids hardcoded in `ADMIN_USERS`. Both are deliberately only changeable in
 * the editor, and a button that cannot work is worse than no button. The
 * actions re-check it; this field only decides what is drawn.
 */
export function toRow(user) {
  const email = user.primaryEmailAddress?.emailAddress
    || user.emailAddresses?.[0]?.emailAddress
    || "";
  const master = isMasterAdmin(user);
  return {
    id: user.id,
    name: [user.firstName, user.lastName].filter(Boolean).join(" ") || email || user.id,
    email,
    imageUrl: user.imageUrl || "",
    full: isFullAdmin(user),
    scopes: grantedScopes(user),
    master,
    inCode: isAllowlistedAdmin(user.id),
    codeRole: ADMIN_USERS[user.id] || null,
    locked: master || isAllowlistedAdmin(user.id),
    /* Set by `setAccountScopes`; absent for the accounts whose role was typed
       into the Clerk dashboard before this screen existed. */
    changedAt: user.publicMetadata?.accessChangedAt || null,
  };
}

/** Whether this account has any admin access at all. */
function hasAnyAccess(user) {
  return isFullAdmin(user) || grantedScopes(user).length > 0;
}

/**
 * Everyone who has access right now.
 *
 * A scan rather than a query: Clerk's user list filters by email, phone and id
 * but not by metadata, and the alternative — a second list of admins in our
 * own database — is a second answer to "who is an admin" that can disagree
 * with the first. Reading a few hundred accounts on a screen the master admin
 * opens a handful of times a year is the cheaper mistake.
 */
export async function listAdminAccounts() {
  const api = await users();
  const rows = [];
  let scanned = 0;
  let total = 0;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, totalCount } = await api.getUserList({
      limit: PAGE_SIZE,
      offset: scanned,
      orderBy: "-created_at",
    });
    total = totalCount ?? data.length;
    for (const user of data) if (hasAnyAccess(user)) rows.push(toRow(user));
    scanned += data.length;
    if (data.length < PAGE_SIZE || scanned >= total) break;
  }

  /* Full admins first, then the conditional ones, each alphabetically — the
     list is read to answer "who can do what", and that grouping answers it. */
  rows.sort((a, b) => Number(b.full) - Number(a.full) || a.name.localeCompare(b.name));
  return { rows, total, truncated: scanned < total };
}

/**
 * The account behind a typed email address, or null.
 *
 * Clerk's `emailAddress` filter is re-checked here rather than trusted: the
 * master admin is about to hand someone access on the strength of an address
 * they typed, and a partial match ("gyan@" finding "gyandeep@") would hand it
 * to the wrong person.
 */
export async function findAccountByEmail(email) {
  const api = await users();
  const { data } = await api.getUserList({ emailAddress: [email], limit: 10 });
  return (
    data.find((user) =>
      (user.emailAddresses || []).some(
        (entry) => String(entry.emailAddress || "").toLowerCase() === email
      )
    ) || null
  );
}

export async function getAccount(userId) {
  const api = await users();
  return api.getUser(userId);
}

/**
 * Writes one account's access and returns the row to redraw.
 *
 * `null` deletes a metadata key in Clerk, which is what makes the three states
 * exclusive: a full admin has no `scopes`, a conditional admin has no `role`,
 * and a revoked account has neither. Without the deletes, demoting a full
 * admin to scan-only would leave `role: "admin"` behind and change nothing.
 */
export async function setAccountScopes(userId, { full, scopes }) {
  const api = await users();
  const clean = full ? [] : ADMIN_SCOPE_KEYS.filter((key) => scopes.includes(key));
  const user = await api.updateUserMetadata(userId, {
    publicMetadata: {
      role: full ? "admin" : null,
      scopes: full || clean.length === 0 ? null : clean,
      accessChangedAt: new Date().toISOString(),
    },
  });
  return toRow(user);
}
