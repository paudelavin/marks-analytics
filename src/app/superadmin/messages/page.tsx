import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/licences";
import { readRange, rangeWhere } from "@/lib/date-range";
import { DateRangeFields } from "@/components/date-range-fields";
import { setMessageRead } from "./actions";

const ROLE: Record<string, string> = { school: "School", teacher: "Teacher", parent: "Parent", student: "Student", other: "Other" };

export default async function Page({ searchParams }: PageProps<"/superadmin/messages">) {
  await requireRole("SUPERADMIN");
  const sp = await searchParams;
  const range = readRange(sp);
  const show = sp.show === "unread" ? "unread" : "all";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const messages = await db.contactMessage.findMany({
    where: {
      createdAt: rangeWhere(range),
      ...(show === "unread" && { readAt: null }),
      ...(q && { OR: ["name", "email", "organisation", "message"].map((f) => ({ [f]: { contains: q, mode: "insensitive" as const } })) }),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const unread = await db.contactMessage.count({ where: { readAt: null } });
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Messages</h1>
        <p className="text-sm text-mut">Sent from the Contact us page. {unread} unread.</p>
      </div>
      <form className="card flex flex-wrap items-end gap-3 bg-bg p-4" method="get">
        <div><label className="label" htmlFor="m-q">Search</label><input id="m-q" name="q" defaultValue={q} className="input w-56" placeholder="Name, email, school, text" /></div>
        <div>
          <label className="label" htmlFor="m-show">Show</label>
          <select id="m-show" name="show" defaultValue={show} className="input w-36"><option value="all">All</option><option value="unread">Unread only</option></select>
        </div>
        <DateRangeFields from={range.from} to={range.to} label="Received" />
        <button className="btn-primary">Apply</button>
      </form>
      {messages.length === 0 ? (
        <p className="card p-8 text-center text-mut">No messages.</p>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) => (
            <li key={m.id} id={m.id} className={`card bg-bg p-4 ${m.readAt ? "" : "border-l-4 border-l-pri"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <b>{m.name}</b>{m.role && <span className="ml-2 rounded-full bg-card px-2 py-0.5 text-xs">{ROLE[m.role] ?? m.role}</span>}
                  <p className="text-sm text-mut">
                    <a href={`mailto:${m.email}`} className="text-pri hover:underline">{m.email}</a>
                    {m.phone && <> · <a href={`tel:${m.phone}`} className="hover:underline">{m.phone}</a></>}
                    {m.organisation && <> · {m.organisation}</>}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm text-mut">
                  {formatDateTime(m.createdAt)}
                  <form action={setMessageRead.bind(null, m.id, !m.readAt)}>
                    <button className="btn-ghost px-2.5 py-1">{m.readAt ? "Mark unread" : "Mark read"}</button>
                  </form>
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm">{m.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
