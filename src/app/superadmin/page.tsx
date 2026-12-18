import Link from "next/link";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/licences";

const DAY = 864e5;

function Tile({ label, value, sub, href, alert }: { label: string; value: number | string; sub?: string; href?: string; alert?: boolean }) {
  const body = (
    <>
      <div className="text-sm text-mut">{label}</div>
      <div className={`mt-1 text-3xl font-bold ${alert ? "text-acc" : ""}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-mut">{sub}</div>}
    </>
  );
  return href ? <Link href={href} className="card block bg-bg p-4 hover:border-pri">{body}</Link> : <div className="card bg-bg p-4">{body}</div>;
}

export default async function Page() {
  await requireRole("SUPERADMIN");
  const now = new Date();
  const monthStart = new Date(new Date(now.getTime() + 345 * 60e3).toISOString().slice(0, 7) + "-01T00:00:00+05:45"); // 1st of this month, Nepal time
  const in30 = new Date(now.getTime() + 30 * DAY);
  const ago30 = new Date(now.getTime() - 30 * DAY);
  const activeLicence = { status: "ACTIVE" as const, startsAt: { lte: now }, endsAt: { gt: now } };

  const unreadMessages = await db.contactMessage.count({ where: { readAt: null } });
  const [schools, indies, students, teachers, pending, active, expiring, exams, examsMonth, published, newOrgs, recentReqs, recentOrgs, recentExams] = await Promise.all([
    db.organisation.count({ where: { type: "SCHOOL" } }),
    db.organisation.count({ where: { type: "INDEPENDENT" } }),
    db.student.count(),
    db.user.count({ where: { role: "TEACHER", ownedOrganisation: null } }),
    db.licenceRequest.count({ where: { status: "PENDING" } }),
    db.licence.count({ where: activeLicence }),
    db.licence.count({ where: { ...activeLicence, endsAt: { gt: now, lte: in30 } } }),
    db.exam.count(),
    db.exam.count({ where: { createdAt: { gte: monthStart } } }),
    db.reportPublication.count(),
    db.organisation.count({ where: { createdAt: { gte: ago30 } } }),
    db.licenceRequest.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 5, include: { organisation: true, grades: { include: { grade: true } } } }),
    db.organisation.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    db.exam.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { organisation: true, subject: true, grade: true, createdBy: { select: { name: true } } } }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        <Tile label="Waiting licence requests" value={pending} href="/superadmin/licences" alert={pending > 0} sub={pending ? "Need your decision" : "All decided"} />
        <Tile label="Active grade licences" value={active} href="/superadmin/licences?tab=active" />
        <Tile label="Expiring in 30 days" value={expiring} href="/superadmin/licences?tab=expiring" />
        <Tile label="New accounts (30 days)" value={newOrgs} />
        <Tile label="Schools" value={schools} href="/superadmin/schools" />
        <Tile label="Independent teachers" value={indies} href="/superadmin/teachers" />
        <Tile label="Students" value={students} sub={`${teachers} school teacher${teachers === 1 ? "" : "s"}`} />
        <Tile label="Unread messages" value={unreadMessages} href="/superadmin/messages" alert={unreadMessages > 0} sub="From the Contact us page" />
        <Tile label="Exams" value={exams} href="/superadmin/exams" sub={`${examsMonth} this month · ${published} reports published`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card bg-bg p-5">
          <h2 className="mb-2 font-bold">Waiting requests</h2>
          {recentReqs.length === 0 ? <p className="text-sm text-mut">Nothing waiting.</p> : (
            <ul className="divide-y divide-line text-sm">
              {recentReqs.map((r) => (
                <li key={r.id} className="py-2">
                  <b>{r.organisation.name}</b> <span className="text-mut">· {r.grades.map((g) => g.grade.name).join(", ")} · {r.durationMonths} mo</span>
                  <span className="block text-xs text-mut">{formatDateTime(r.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/superadmin/licences" className="mt-2 inline-block text-sm font-semibold text-pri">All requests →</Link>
        </section>
        <section className="card bg-bg p-5">
          <h2 className="mb-2 font-bold">Newest accounts</h2>
          <ul className="divide-y divide-line text-sm">
            {recentOrgs.map((o) => (
              <li key={o.id} className="py-2">
                <Link href={`/superadmin/accounts/${o.id}`} className="font-semibold hover:underline">{o.name}</Link>
                <span className="text-mut"> · {o.type === "SCHOOL" ? "School" : "Independent teacher"}</span>
                <span className="block text-xs text-mut">{formatDateTime(o.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card bg-bg p-5">
          <h2 className="mb-2 font-bold">Newest exams</h2>
          {recentExams.length === 0 ? <p className="text-sm text-mut">No exams yet.</p> : (
            <ul className="divide-y divide-line text-sm">
              {recentExams.map((e) => (
                <li key={e.id} className="py-2">
                  <Link href={`/superadmin/exams/${e.id}`} className="font-semibold hover:underline">{e.title}</Link>
                  <span className="text-mut"> · {e.grade.name} {e.subject.name}</span>
                  <span className="block text-xs text-mut">{e.organisation.name} · {e.createdBy.name} · {formatDateTime(e.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
