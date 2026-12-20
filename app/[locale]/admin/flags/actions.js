"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth-config";
import { setFlag } from "@/lib/flags";

/**
 * Pages that read a flag at build time and would otherwise keep answering from
 * their own cache after it was switched.
 *
 * Most of this site's flags are read by dynamic pages, where the next request
 * sees the new value and there is nothing to do. The exceptions are the donate
 * landing pages, which are prerendered and revalidate on a timer — without
 * this, flipping a switch here and reloading the page shows the old state for
 * up to an hour, which reads as a broken switch and invites somebody to flip it
 * again.
 *
 * Keyed by flag so an unrelated toggle does not drop a cached page for nothing.
 */
const REVALIDATES = {
  "donations.open": ["/[locale]/donate", "/[locale]/donate/nitya-seva"],
  "donations.nitya_test_tier": ["/[locale]/donate/nitya-seva"],
};

export async function toggleFlag(key, enabled) {
  const userId = await requireAdmin("flags");
  await setFlag(key, enabled, { updatedBy: userId });
  revalidatePath("/[locale]/admin/flags", "page");
  for (const path of REVALIDATES[key] ?? []) revalidatePath(path, "page");
}
