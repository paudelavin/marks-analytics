import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/licences";
import { OrgForm, PasswordForm } from "./account-forms";
import { getT } from "@/lib/i18n/server";
import { EmailStudentsSwitch, PhotoUpload, ReportNameForm } from "./photo-upload";
import { orgLogoUrl, userPhotoUrl } from "@/lib/photos";

const ROLE: Record<string, string> = { SUPERADMIN: "Superadmin", SCHOOL: "School admin", TEACHER: "Teacher", STUDENT: "Student" };

export default async function Page({ searchParams }: PageProps<"/account">) {
  const user = await requireUser();
  const sp = await searchParams;
  const t = await getT();
  const first = user.mustChangePassword || sp.first === "1";
  const row = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    include: { photo: { select: { updatedAt: true } }, organisation: { include: { logo: { select: { updatedAt: true } } } }, student: { include: { section: { include: { grade: true } } } } },
  });
  const org = row.organisation;
  const owner = !!org && org.ownerId === user.id;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">{t("My account")}</h1>
      {user.mustChangePassword && (
        <p role="alert" className="rounded-lg bg-b2/10 px-4 py-3 text-sm text-b2">
          {t("Your password was reset by your admin. Please choose your own password before you continue.")}
        </p>
      )}

      <section className="card bg-bg p-5">
        <h2 className="mb-3 text-lg font-bold">{t("Profile")}</h2>
        <div className="mb-4">
          <PhotoUpload kind="user" current={row.photo ? userPhotoUrl(row.id, row.photo.updatedAt) : null} fallback={row.name.trim().charAt(0).toUpperCase()} />
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-mut">{t("Name")}</dt><dd className="font-semibold">{row.name}</dd>
          <dt className="text-mut">{t("Email")}</dt><dd>{row.email}</dd>
          <dt className="text-mut">{t("Role")}</dt><dd>{t(ROLE[row.role])}{org && !owner && org.type === "SCHOOL" ? ` · ${org.name}` : ""}</dd>
          {row.student && (
            <>
              <dt className="text-mut">{t("Class")}</dt><dd>{row.student.section.grade.name} · {t("Section")} {row.student.section.name} · {t("Roll")} {row.student.rollNo}</dd>
              <dt className="text-mut">{t("Student ID")}</dt><dd>{row.student.studentCode}</dd>
            </>
          )}
          <dt className="text-mut">{t("Password last changed")}</dt><dd>{formatDateTime(row.passwordChangedAt)}</dd>
        </dl>
        {!owner && row.role !== "SUPERADMIN" && (
          <p className="mt-3 text-sm text-mut">{org?.type === "SCHOOL" ? t("To change your name or email, ask your school admin.") : t("To change your name or email, ask your teacher.")}</p>
        )}
      </section>

      <section className="card bg-bg p-5">
        <h2 className="mb-3 text-lg font-bold">{first ? t("Choose your password") : t("Change password")}</h2>
        <PasswordForm first={user.mustChangePassword} />
      </section>

      {owner && org && (
        <section className="card bg-bg p-5">
          <h2 className="text-lg font-bold">{t("On your reports")}</h2>
          <p className="mb-4 text-sm text-mut">{t("Your logo and name appear at the top of every report and PDF from your account. If you don't upload a logo, none is shown.")}</p>
          <div className="space-y-5">
            <PhotoUpload kind="org" current={org.logo ? orgLogoUrl(org.id, org.logo.updatedAt) : null} fallback={t("Logo")} />
            <ReportNameForm initial={org.reportName ?? ""} placeholder={org.name} />
          </div>
        </section>
      )}

      {owner && org && (
        <section className="card bg-bg p-5">
          <h2 className="mb-3 text-lg font-bold">{t("Emails")}</h2>
          <EmailStudentsSwitch initial={org.emailStudents} />
        </section>
      )}

      {owner && org && (
        <section className="card bg-bg p-5">
          <h2 className="mb-3 text-lg font-bold">{org.type === "SCHOOL" ? t("School details") : t("Your details")}</h2>
          <OrgForm isSchool={org.type === "SCHOOL"} initial={{ name: org.name, place: org.place ?? "", phone: org.phone ?? "", contactPerson: org.contactPerson ?? "" }} />
        </section>
      )}
    </div>
  );
}
