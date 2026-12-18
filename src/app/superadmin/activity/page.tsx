import Link from "next/link";
import { db } from "@/lib/db";
import { DateRangeFields } from "@/components/date-range-fields";
import { CATEGORIES, activityWhere, categoryOf, deviceOf, hoursAgo, labelOf, npTime, readFilter } from "@/lib/activity";

const PER = 50;
const ROLE: Record<string, string> = { SUPERADMIN: "Superadmin", SCHOOL: "School admin", TEACHER: "Teacher", STUDENT: "Student" };

/** Everything that happens in Ankada, newest first. Superadmin only (see the layout). */
export default async function Page({ searchParams }: PageProps<"/superadmin/activity">) {
  const sp = await searchParams;
  const f = readFilter(sp);
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : 1) || 1);
  const where = await activityWhere(f);
  const dayAgo = hoursAgo(24);
  const [rows, total, orgs, last24, failed24, logins24, users24] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { actor: { select: { name: true, email: true } } } }),
    db.auditLog.count({ where }),
    db.organisation.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }),
    db.auditLog.count({ where: { createdAt: { gte: dayAgo } } }),
    db.auditLog.count({ where: { createdAt: { gte: dayAgo }, outcome: "FAILED" } }),
    db.auditLog.count({ where: { createdAt: { gte: dayAgo }, action: "LOGIN" } }),
    db.auditLog.findMany({ where: { createdAt: { gte: dayAgo }, actorId: { not: null } }, distinct: ["actorId"], select: { actorId: true } }),
  ]);
  const orgName = new Map(orgs.map((o) => [o.id, o.name]));
  const pages = Math.max(1, Math.ceil(total / PER));
  const params = Object.fromEntries(Object.entries({ from: f.from, to: f.to, org: f.org, role: f.role, cat: f.cat, outcome: f.outcome, q: f.q }).filter(([, v]) => v));
  const link = (extra: Record<string, string>) => `?${new URLSearchParams({ ...params, ...extra })}`;
  const filtered = Object.keys(params).length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-bold">Activity log</h1>
          <p className="text-sm text-mut">Everything that happens in Ankada: sign-ins, sign-ups, failed attempts, exams, marks, reports, licences, master data, downloads and page visits. Newest first; times are Nepal time.</p>
        </div>
        <a href={`/api/superadmin/activity${link({}).replace(/^\?$/, "")}`} className="btn-ghost">Download CSV</a>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {([["Events in the last 24 hours", last24, ""], ["Failed in the last 24 hours", failed24, failed24 ? "text-acc" : ""], ["Log-ins in the last 24 hours", logins24, ""], ["People active in the last 24 hours", users24.length, ""]] as const).map(([l, v, c]) => (
          <div key={l} className="card bg-bg p-4"><div className="text-sm text-mut">{l}</div><div className={`mt-1 text-2xl font-bold ${c}`}>{v}</div></div>
        ))}
      </div>

      <form method="get" className="card flex flex-wrap items-end gap-3 bg-bg p-4">
        <div className="min-w-56 flex-[2]">
          <label className="label" htmlFor="f-q">Search</label>
          <input id="f-q" name="q" defaultValue={f.q} className="input" placeholder="Name, email, action, IP, page or ID" />
        </div>
        <div>
          <label className="label" htmlFor="f-cat">What</label>
          <select id="f-cat" name="cat" defaultValue={f.cat} className="input w-56">
            <option value="">Everything</option>
            <option value="nopages">Everything except page visits</option>
            {CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-outcome">Result</label>
          <select id="f-outcome" name="outcome" defaultValue={f.outcome} className="input w-32">
            <option value="">All</option><option value="SUCCESS">Success</option><option value="FAILED">Failed</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-role">Who</label>
          <select id="f-role" name="role" defaultValue={f.role} className="input w-40">
            <option value="">Everyone</option>
            {Object.entries(ROLE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            <option value="GUEST">Not logged in</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-org">Account</label>
          <select id="f-org" name="org" defaultValue={f.org} className="input w-56">
            <option value="">All accounts</option>
            {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}{o.type === "INDEPENDENT" ? " (teacher)" : ""}</option>)}
          </select>
        </div>
        <DateRangeFields from={f.from} to={f.to} label="Date" />
        <button className="btn-primary">Apply</button>
        {filtered && <Link href="/superadmin/activity" className="btn-ghost">Clear</Link>}
      </form>

      <div className="card overflow-x-auto bg-bg">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="bg-card text-left text-mut">
            <tr><th className="p-2.5">When</th><th className="p-2.5">Who</th><th className="p-2.5">What</th><th className="p-2.5">Result</th><th className="p-2.5">Where from</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const d = (r.details ?? null) as Record<string, unknown> | null;
              const err = d && typeof d.error === "string" ? d.error : "";
              return (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="whitespace-nowrap p-2.5 text-xs">{npTime(r.createdAt)}</td>
                  <td className="p-2.5">
                    {r.actor ? <><b>{r.actor.name}</b><div className="text-xs text-mut">{r.actor.email}</div></> : <span className="text-mut">{r.actorId ? "Deleted user" : r.entityType === "System" || !r.ip ? "System" : "Not logged in"}</span>}
                    <div className="text-xs text-mut">{[r.role && ROLE[r.role], r.organisationId && orgName.get(r.organisationId)].filter(Boolean).join(" · ")}</div>
                  </td>
                  <td className="p-2.5">
                    <b>{labelOf(r.action)}</b> <span className="text-xs text-mut">· {categoryOf(r.action)}</span>
                    {r.action === "PAGE_VIEW" ? <div className="break-all text-xs text-mut">{r.path ?? r.entityId}</div>
                      : r.entityId !== "-" && <div className="break-all text-xs text-mut">{r.entityType} {r.entityId}</div>}
                    {d && Object.keys(d).length > 0 && (
                      <details className="mt-1 text-xs"><summary className="cursor-pointer text-pri">Details</summary>
                        <pre className="mt-1 max-w-xl overflow-x-auto whitespace-pre-wrap rounded bg-card p-2">{JSON.stringify(d, null, 2)}</pre>
                      </details>
                    )}
                  </td>
                  <td className="p-2.5">
                    {r.outcome === "FAILED"
                      ? <><span className="rounded-full bg-acc/10 px-2 py-0.5 text-xs font-semibold text-acc">Failed</span>{err && <div className="mt-1 max-w-56 text-xs text-acc">{err}</div>}</>
                      : <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">Success</span>}
                  </td>
                  <td className="p-2.5 text-xs text-mut">
                    {r.ip && <div>IP {r.ip}</div>}
                    {r.userAgent && <div>{deviceOf(r.userAgent)}</div>}
                    {r.action !== "PAGE_VIEW" && r.path && <div className="break-all">{r.path}</div>}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-mut">No data to show</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-mut">{total.toLocaleString()} records · page {page} of {pages}</span>
        <span className="ml-auto flex gap-2">
          {page > 1 && <Link href={link({ page: String(page - 1) })} className="btn-ghost">← Newer</Link>}
          {page < pages && <Link href={link({ page: String(page + 1) })} className="btn-ghost">Older →</Link>}
        </span>
      </div>
    </div>
  );
}
