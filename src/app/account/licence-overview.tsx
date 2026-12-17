import { db } from "@/lib/db";
import { daysLeft, formatDate, gradeLicenceOverview, type LicenceState } from "@/lib/licences";
import { RequestLicence } from "./request-licence";
import { after } from "next/server";
import { appUrl } from "@/lib/email";
import { runLicenceReminders } from "@/lib/licence-reminders";

const STATE_LABEL: Record<LicenceState, { text: string; cls: string }> = {
  ACTIVE: { text: "Active", cls: "bg-b4/15 text-b4" },
  EXPIRING: { text: "Expiring soon", cls: "bg-b2/15 text-b2" },
  EXPIRED: { text: "Expired", cls: "bg-b0/15 text-b0" },
  CANCELLED: { text: "Cancelled", cls: "bg-acc/15 text-acc" },
};

/** Overview of an organisation's grade licences, with the Request licence button. Used by schools and independent teachers. */
export async function LicenceOverview({ organisationId, orgName, welcome }: { organisationId: string; orgName: string; welcome?: boolean }) {
  // Catch up on any licence reminder that is due, after the page is sent (the daily cron does the same).
  const base = await appUrl();
  after(() => runLicenceReminders(base, organisationId).catch((e) => console.error("Licence reminders failed", e)));
  const [overview, requests] = await Promise.all([
    gradeLicenceOverview(organisationId),
    db.licenceRequest.findMany({
      where: { organisationId },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { grades: { include: { grade: true } } },
    }),
  ]);
  const anyActive = overview.some((o) => o.state === "ACTIVE" || o.state === "EXPIRING");
  const licensed = overview.filter((o) => o.latest);

  return (
    <div className="space-y-6">
      <section className={`rounded-xl p-6 ${anyActive ? "card" : "border-2 border-acc/40 bg-acc/5"}`}>
        <h1 className="text-2xl font-bold">{welcome ? `Welcome, ${orgName}` : orgName}</h1>
        {anyActive ? (
          <p className="mt-1 text-mut">Your licensed grades are below. Request more grades or renew any time in the last 30 days of a licence.</p>
        ) : (
          <p className="mt-1 text-mut">
            Request a licence for the grades you teach. Once the superadmin approves it, you can set up sections, add students and run exams with full analytics.
          </p>
        )}
        <div className="mt-4">
          <RequestLicence
            highlight={!anyActive}
            grades={overview.map((o) => ({
              id: o.grade.id,
              name: o.grade.name,
              canRequest: o.canRequest,
              note: o.pending ? "waiting" : o.state === "ACTIVE" ? "active" : o.state === "EXPIRING" ? "renew" : undefined,
            }))}
          />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Grade licences</h2>
        {licensed.length === 0 ? (
          <p className="card p-5 text-sm text-mut">No licences yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-sm">
              <thead className="bg-card text-left text-mut">
                <tr><th className="p-3">Grade</th><th className="p-3">Status</th><th className="p-3">Starts</th><th className="p-3">Ends</th><th className="p-3">Note</th></tr>
              </thead>
              <tbody>
                {licensed.map(({ grade, latest, state }) => (
                  <tr key={grade.id} className="border-t border-line">
                    <td className="p-3 font-semibold">{grade.name}</td>
                    <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATE_LABEL[state!].cls}`}>{STATE_LABEL[state!].text}</span></td>
                    <td className="p-3">{formatDate(latest!.startsAt)}</td>
                    <td className="p-3">{formatDate(latest!.endsAt)}</td>
                    <td className="p-3 text-mut">
                      {state === "EXPIRING" && `${daysLeft(latest!.endsAt)} days left`}
                      {state === "CANCELLED" && latest!.cancelReason && `Reason: ${latest!.cancelReason}. `}
                      {(state === "EXPIRED" || state === "CANCELLED") && "Past reports stay available. Request again to run new exams."}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {requests.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Your requests</h2>
          <ul className="space-y-2">
            {requests.map((r) => (
              <li key={r.id} className="card flex flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm">
                <span className="font-semibold">{r.grades.map((g) => g.grade.name).join(", ")}</span>
                <span className="text-mut">{r.durationMonths} month{r.durationMonths > 1 ? "s" : ""} · sent {formatDate(r.createdAt)}</span>
                <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${r.status === "PENDING" ? "bg-b2/15 text-b2" : r.status === "APPROVED" ? "bg-b4/15 text-b4" : "bg-acc/15 text-acc"}`}>
                  {r.status === "PENDING" ? "Waiting for approval" : r.status === "APPROVED" ? "Approved" : "Rejected"}
                </span>
                {r.status === "REJECTED" && r.reason && <span className="w-full text-mut">Reason: {r.reason}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
