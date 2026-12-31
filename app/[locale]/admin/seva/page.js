import { setRequestLocale, getTranslations } from "next-intl/server";
import { clerkConfigured, getAdminUser, redirectSignedOut } from "@/lib/auth-config";
import { dbConnect } from "@/lib/db/connect";
import SevaVolunteer from "@/models/SevaVolunteer";
import { Panel } from "@/components/site/Panel";
import { SevaVolunteersTable } from "@/components/admin/SevaVolunteersTable";

/**
 * /admin/seva — everyone who offered their talent behind the Talent Hunt QR.
 *
 * Its own screen rather than a tab of the course register: those rows point at
 * a Course and are a register, these are a *roster* — a coordinator opens this
 * to answer "who can edit a reel this Saturday", which is a question the other
 * table has no column for.
 *
 * Every row is sent to the browser and filtered there, the same as the other
 * registers here. This is a temple's volunteer list — hundreds of rows, and a
 * round trip per keystroke would be slower and more code.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { robots: { index: false, follow: false } };
}

export default async function AdminSevaPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin");

  await redirectSignedOut(locale);
  const admin = clerkConfigured ? await getAdminUser("seva") : null;
  if (!admin) {
    return (
      <div className="mx-auto max-w-lg px-5 py-24 text-center">
        <Panel className="p-10 text-muted-foreground">Admins only.</Panel>
      </div>
    );
  }

  let rows = [];
  let failed = false;
  try {
    await dbConnect();
    const docs = await SevaVolunteer.find({})
      .select(
        "name phone email age gender profession address hoursPerWeek daysPerWeek areas availability note createdAt",
      )
      .sort({ createdAt: -1 })
      .lean();
    rows = docs.map((doc) => ({
      id: String(doc._id),
      name: doc.name,
      phone: doc.phone,
      email: doc.email || "",
      age: doc.age ?? null,
      gender: doc.gender || "",
      profession: doc.profession || "",
      address: doc.address || "",
      hoursPerWeek: doc.hoursPerWeek ?? null,
      daysPerWeek: doc.daysPerWeek ?? null,
      areas: doc.areas || [],
      availability: doc.availability || "",
      note: doc.note || "",
      createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    }));
  } catch (error) {
    console.error("[admin/seva] load failed", error);
    failed = true;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:px-10 md:py-14">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
        {t("sv_title")}
      </h1>
      <p className="mt-2 text-muted-foreground">{t("sv_subtitle")}</p>

      {failed ? (
        <Panel className="mt-8 p-8 text-center text-muted-foreground">
          {t("reg_load_failed")}
        </Panel>
      ) : (
        <SevaVolunteersTable rows={rows} />
      )}
    </div>
  );
}
