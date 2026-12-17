import Link from "next/link";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, licenceState, daysLeft, type LicenceState } from "@/lib/licences";
import type { Prisma } from "@/generated/prisma/client";
import { DateRangeFields } from "@/components/date-range-fields";
import { readRange, rangeWhere } from "@/lib/date-range";
import { CancelLicence, RequestDecision } from "./decision-buttons";

const TABS = [
  { key: "waiting", label: "Waiting" },
  { key: "active", label: "Active" },
  { key: "expiring", label: "Expiring soon" },
  { key: "rejected", label: "Rejected" },
  { key: "expired", label: "Expired" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const STATE_BADGE: Record<LicenceState, string> = {
  ACTIVE: "bg-b4/15 text-b4",
  EXPIRING: "bg-b2/15 text-b2",
  EXPIRED: "bg-b0/15 text-b0",
  CANCELLED: "bg-acc/15 text-acc",
};

function orgSearch(q: string): Prisma.OrganisationWhereInput | undefined {
  if (!q) return undefined;
  return {
    OR: [
      { name: { contains: q, mode: "insensitive" } },
      { place: { contains: q, mode: "insensitive" } },
      { owner: { email: { contains: q, mode: "insensitive" } } },
    ],
  };
}

export default async function Page({ searchParams }: PageProps<"/superadmin/licences">) {
  const sp = await searchParams;
  const tab: Tab = (TABS.find((t) => t.key === sp.tab)?.key ?? "waiting") as Tab;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const orgWhere = orgSearch(q);
  const range = readRange(sp);
  const created = rangeWhere(range);
  const now = new Date();

  const [requests, licences] = await Promise.all([
    tab === "waiting" || tab === "rejected" || tab === "all"
      ? db.licenceRequest.findMany({
          where: { status: tab === "waiting" ? "PENDING" : tab === "rejected" ? "REJECTED" : undefined, organisation: orgWhere, createdAt: created },
          // Newest first everywhere.
          orderBy: { createdAt: "desc" },
          include: { grades: { include: { grade: true } }, organisation: { include: { owner: true } } },
        })
      : Promise.resolve([]),
    tab !== "waiting" && tab !== "rejected"
      ? db.licence.findMany({
          where: { organisation: orgWhere },
          // Expiring soon lists the soonest end first; every other tab shows the newest grant first.
          orderBy: tab === "expiring" ? { endsAt: "asc" } : { createdAt: "desc" },
          include: { grade: true, organisation: { include: { owner: true } } },
        })
      : Promise.resolve([]),
  ]);

  const filteredLicences = licences.filter((l) => {
    const s = licenceState(l, now);
    if (created && !((!range.gte || l.createdAt >= range.gte) && (!range.lt || l.createdAt < range.lt))) return false;
    if (tab === "active") return s === "ACTIVE" || s === "EXPIRING";
    if (tab === "expiring") return s === "EXPIRING";
    if (tab === "expired") return s === "EXPIRED";
    if (tab === "cancelled") return s === "CANCELLED";
    return true;
  });
  // For the cancel flow: every active licence per account.
  const activeByOrg = new Map<string, { id: string; grade: string }[]>();
  for (const l of licences) {
    const s = licenceState(l, now);
    if (s === "ACTIVE" || s === "EXPIRING") activeByOrg.set(l.organisationId, [...(activeByOrg.get(l.organisationId) ?? []), { id: l.id, grade: l.grade.name }]);
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Licence requests</h1>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav className="flex flex-wrap gap-1 rounded-lg bg-card p-1 text-sm font-semibold">
          {TABS.map((t) => (
            <Link key={t.key} href={`?${new URLSearchParams(Object.entries({ tab: t.key, q, from: range.from, to: range.to }).filter(([, v]) => v))}`} className={`rounded-md px-3 py-1.5 ${tab === t.key ? "bg-bg shadow-sm" : "text-mut"}`}>
              {t.label}
            </Link>
          ))}
        </nav>
        <form className="ml-auto flex flex-wrap items-end gap-2">
          <input type="hidden" name="tab" value={tab} />
          <div>
            <label className="label" htmlFor="f-q">Search</label>
            <input id="f-q" name="q" defaultValue={q} className="input w-56" placeholder="Name, email or place" />
          </div>
          <DateRangeFields from={range.from} to={range.to} label={tab === "waiting" || tab === "rejected" ? "Requested" : "Requested or granted"} />
          <button className="btn-primary">Apply</button>
          {(q || range.from || range.to) && <Link href={`?tab=${tab}`} className="btn-ghost">Clear</Link>}
        </form>
      </div>

      {requests.length > 0 && (
        <ul className="mb-6 space-y-3">
          {requests.map((r) => (
            <li key={r.id} className="card flex flex-wrap items-center gap-x-6 gap-y-3 bg-bg p-4">
              <div className="min-w-56">
                <p className="font-semibold">{r.organisation.name}</p>
                <p className="text-sm text-mut">
                  {r.organisation.type === "SCHOOL" ? "School" : "Independent teacher"} · {r.organisation.owner.email}
                  {r.organisation.place ? ` · ${r.organisation.place}` : ""}
                </p>
              </div>
              <div className="text-sm">
                <p><b>{r.grades.map((g) => g.grade.name).join(", ")}</b> for {r.durationMonths} month{r.durationMonths > 1 ? "s" : ""}</p>
                <p className="text-mut">Requested {formatDateTime(r.createdAt)}</p>
              </div>
              <div className="ml-auto">
                {r.status === "PENDING" ? (
                  <RequestDecision requestId={r.id} />
                ) : (
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.status === "APPROVED" ? "bg-b4/15 text-b4" : "bg-acc/15 text-acc"}`}>
                    {r.status === "APPROVED" ? "Approved" : `Rejected${r.reason ? `: ${r.reason}` : ""}`}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {filteredLicences.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="bg-card text-left text-mut">
              <tr><th className="p-3">Account</th><th className="p-3">Grade</th><th className="p-3">Status</th><th className="p-3">Granted</th><th className="p-3">Starts</th><th className="p-3">Ends</th><th className="p-3"></th></tr>
            </thead>
            <tbody>
              {filteredLicences.map((l) => {
                const s = licenceState(l, now);
                return (
                  <tr key={l.id} className="border-t border-line align-top">
                    <td className="p-3">
                      <p className="font-semibold">{l.organisation.name}</p>
                      <p className="text-mut">{l.organisation.type === "SCHOOL" ? "School" : "Independent teacher"} · {l.organisation.owner.email}</p>
                    </td>
                    <td className="p-3">{l.grade.name}</td>
                    <td className="p-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATE_BADGE[s]}`}>
                        {s === "ACTIVE" ? "Active" : s === "EXPIRING" ? `Expiring · ${daysLeft(l.endsAt)} days` : s === "EXPIRED" ? "Expired" : "Cancelled"}
                      </span>
                      {s === "CANCELLED" && l.cancelReason && <p className="mt-1 text-mut">{l.cancelReason}</p>}
                    </td>
                    <td className="p-3">{formatDate(l.createdAt)}</td>
                    <td className="p-3">{formatDate(l.startsAt)}</td>
                    <td className="p-3">{formatDate(l.endsAt)}</td>
                    <td className="p-3">
                      {(s === "ACTIVE" || s === "EXPIRING") && (
                        <CancelLicence accountName={l.organisation.name} licences={activeByOrg.get(l.organisationId) ?? []} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {requests.length === 0 && filteredLicences.length === 0 && (
        <p className="card p-8 text-center text-mut">Nothing here{q ? ` for "${q}"` : ""}.</p>
      )}
    </div>
  );
}
