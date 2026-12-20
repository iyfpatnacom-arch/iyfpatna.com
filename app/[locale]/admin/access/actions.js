"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMasterAdmin } from "@/lib/auth-config";
import { ADMIN_SCOPE_KEYS, isAllowlistedAdmin, isMasterAdmin } from "@/lib/admin-users";
import { findAccountByEmail, getAccount, setAccountScopes } from "@/lib/admin/access";

/**
 * Handing admin access out, and taking it back.
 *
 * Every action starts with `requireMasterAdmin`, which is stricter than the
 * rest of /admin on purpose: a server action is a public POST endpoint
 * whatever page renders the button, and this is the endpoint that can make
 * someone an admin. A full admin cannot reach it — otherwise "full access"
 * would quietly include the right to grant it, and the gate volunteer promoted
 * for one evening could promote the next person for good.
 *
 * Errors come back as message *keys* in the `admin` namespace, the way the
 * settings validator does it, so a refusal is translated like every other
 * string on the site.
 */

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
const userIdSchema = z.string().trim().regex(/^user_[A-Za-z0-9]+$/);
const scopesSchema = z.array(z.enum(ADMIN_SCOPE_KEYS)).max(ADMIN_SCOPE_KEYS.length);

const saveSchema = z
  .object({
    email: emailSchema.optional(),
    userId: userIdSchema.optional(),
    full: z.boolean().default(false),
    scopes: scopesSchema.default([]),
  })
  .refine((value) => Boolean(value.email || value.userId));

/**
 * The accounts this screen refuses to touch, whatever it is asked to do.
 *
 * The master admin, because a UI that can revoke the only account that can
 * grant is a UI that can lock the site's owner out of their own tools, and the
 * ids in `ADMIN_USERS`, because those are set in code and this screen cannot
 * honestly claim to have changed them — `getAdminUser` would keep letting them
 * in from the allowlist and the row would come back unchanged.
 */
function lockReason(user) {
  if (isMasterAdmin(user)) return "access_error_master";
  if (isAllowlistedAdmin(user.id)) return "access_error_in_code";
  return null;
}

/**
 * Grant or change one account's access. Takes an email for someone new and a
 * user id for a row already on screen — one path, because "grant" and "edit"
 * write exactly the same two metadata keys and a second action would be a
 * second place for that to be got wrong.
 *
 * Granting nothing at all is a revoke; the UI sends it through `revokeAccess`
 * so the confirmation can say so, but the write is the same either way.
 */
export async function saveAccess(input) {
  await requireMasterAdmin();

  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "access_error_invalid" };
  const { email, userId, full, scopes } = parsed.data;

  if (!full && scopes.length === 0) return { ok: false, error: "access_error_no_scopes" };

  let account;
  try {
    account = userId ? await getAccount(userId) : await findAccountByEmail(email);
  } catch (err) {
    /* A deleted id, or Clerk being unreachable. Both read the same to the
       person at the keyboard: nothing was changed. */
    console.error("[access] lookup failed", err);
    return { ok: false, error: "access_error_no_user" };
  }
  if (!account) return { ok: false, error: "access_error_no_user" };

  const locked = lockReason(account);
  if (locked) return { ok: false, error: locked };

  try {
    const row = await setAccountScopes(account.id, { full, scopes });
    revalidatePath("/[locale]/admin/access", "page");
    return { ok: true, row };
  } catch (err) {
    console.error("[access] save failed", err);
    return { ok: false, error: "save_failed" };
  }
}

/** Takes every scope away. The account stays; only its access goes. */
export async function revokeAccess(userId) {
  await requireMasterAdmin();

  const parsed = userIdSchema.safeParse(userId);
  if (!parsed.success) return { ok: false, error: "access_error_invalid" };

  let account;
  try {
    account = await getAccount(parsed.data);
  } catch (err) {
    console.error("[access] lookup failed", err);
    return { ok: false, error: "access_error_no_user" };
  }

  const locked = lockReason(account);
  if (locked) return { ok: false, error: locked };

  try {
    const row = await setAccountScopes(account.id, { full: false, scopes: [] });
    revalidatePath("/[locale]/admin/access", "page");
    return { ok: true, row };
  } catch (err) {
    console.error("[access] revoke failed", err);
    return { ok: false, error: "save_failed" };
  }
}
