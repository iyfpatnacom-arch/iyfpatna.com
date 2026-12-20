import { setRequestLocale, getTranslations } from "next-intl/server";
import { clerkConfigured, getAdminUser, redirectSignedOut } from "@/lib/auth-config";
import { dbConnect } from "@/lib/db/connect";
import Registration from "@/models/Registration";
import { Panel } from "@/components/site/Panel";
import { CourseRegistrationsTable } from "@/components/admin/CourseRegistrationsTable";

/**
 * /admin/course-registrations — the free course form's register.
 *
 * Separate from /admin/registrations, which is the paid Discover Yourself
 * enrolment with its money and its door. These rows have neither: they are a
 * name, a phone and which courses somebody ticked, and putting them in the
 * paid dashboard would mean a table of empty payment columns.
 *
 * The course title is read from the row's own snapshot rather than joined back
 * to the Course collection, so a course renamed next term does not rewrite who
 * signed up for what it was called this term.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { robots: { index: false, follow: false } };
}

export default async function CourseRegistrationsPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("admin");

  await redirectSignedOut(locale);
  const admin = clerkConfigured ? await getAdminUser("free_courses") : null;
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
    const docs = await Registration.find({ itemType: "course" })
      .select("name email phone gender maritalStatus mayapurCamp note itemTitle createdAt")
      .sort({ createdAt: -1 })
      .lean();
    rows = docs.map((doc) => ({
      id: String(doc._id),
      name: doc.name,
      email: doc.email,
      phone: doc.phone,
      gender: doc.gender || null,
      maritalStatus: doc.maritalStatus || null,
      mayapurCamp: doc.mayapurCamp || null,
      note: doc.note || null,
      course: doc.itemTitle?.[locale] || doc.itemTitle?.en || "—",
      createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    }));
  } catch (error) {
    console.error("[admin/course-registrations] load failed", error);
    failed = true;
  }

  const courses = [...new Set(rows.map((row) => row.course))].sort();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:px-10 md:py-14">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
        {t("creg_title")}
      </h1>
      <p className="mt-2 text-muted-foreground">{t("creg_subtitle")}</p>

      {failed ? (
        <Panel className="mt-8 p-8 text-center text-muted-foreground">{t("reg_load_failed")}</Panel>
      ) : (
        <CourseRegistrationsTable rows={rows} courses={courses} />
      )}
    </div>
  );
}
