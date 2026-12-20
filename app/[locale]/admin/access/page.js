import { setRequestLocale, getTranslations } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import {
  clerkConfigured,
  getSignedInUser,
  redirectSignedOut,
} from "@/lib/auth-config";
import { ADMIN_SCOPES, isMasterAdmin } from "@/lib/admin-users";
import { listAdminAccounts } from "@/lib/admin/access";
import { Panel } from "@/components/site/Panel";
import { AccessManager } from "@/components/admin/AccessManager";

/**
 * /admin/access — who may open which admin screen.
 *
 * The master admin's screen alone. Not a scope and not reachable by a full
 * admin: see the note on `requireMasterAdmin`.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { robots: { index: false, follow: false } };
}

export default async function AdminAccessPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin");

  await redirectSignedOut(locale);
  const user = clerkConfigured ? await getSignedInUser() : null;
  if (!isMasterAdmin(user)) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center">
        <Panel className="p-10 text-muted-foreground">
          {clerkConfigured ? t("access_master_only") : "Add Clerk keys first."}
        </Panel>
      </div>
    );
  }

  let accounts = { rows: [], total: 0, truncated: false };
  let failed = false;
  try {
    accounts = await listAdminAccounts();
  } catch (error) {
    /* Clerk unreachable. The grant form still works — it looks one address up
       rather than reading the roster — so the page renders without the list
       instead of 500ing on it. */
    console.error("[access] roster failed", error);
    failed = true;
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-14 md:px-10 md:py-20">
      <Link
        href="/admin"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm font-medium text-muted-foreground"
      >
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
        {t("title")}
      </Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
        {t("access_title")}
      </h1>
      <p className="mt-2 text-muted-foreground">{t("access_subtitle")}</p>

      <AccessManager
        accounts={accounts.rows}
        scopes={ADMIN_SCOPES.map(({ key, labelKey, hintKey }) => ({
          key,
          label: t(labelKey),
          hint: t(hintKey),
        }))}
        truncated={accounts.truncated}
        failed={failed}
      />
    </div>
  );
}
