import Link from "next/link";
import { db } from "@/lib/db";
import { markAllRead } from "@/app/account/notification-actions";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/shared";

function ago(d: Date, t: T) {
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return t("just now");
  if (mins < 60) return t("{n} min ago", { n: mins });
  const h = Math.round(mins / 60);
  if (h < 24) return t("{n} h ago", { n: h });
  return t("{n} d ago", { n: Math.round(h / 24) });
}

export async function NotificationBell({ userId }: { userId: string }) {
  const t = await getT();
  const [items, unread] = await Promise.all([
    db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 8 }),
    db.notification.count({ where: { userId, readAt: null } }),
  ]);
  return (
    <details className="relative">
      <summary className="relative grid h-9 w-9 cursor-pointer list-none place-items-center rounded-lg hover:bg-white/10" aria-label={unread ? t("Notifications, {n} unread", { n: unread }) : t("Notifications")}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0" /></svg>
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-acc px-1 text-[10px] font-bold">{unread}</span>}
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-80 rounded-xl border border-line bg-bg p-3 text-ink shadow-lg">
        <div className="mb-2 flex items-center justify-between">
          <b>{t("Notifications")}</b>
          {unread > 0 && (
            <form action={markAllRead}><button className="text-sm font-semibold text-pri hover:underline">{t("Mark all read")}</button></form>
          )}
        </div>
        {items.length === 0 ? (
          <p className="text-sm text-mut">{t("No notifications yet.")}</p>
        ) : (
          <ul className="space-y-1">
            {items.map((n) => (
              <li key={n.id}>
                <Link href={n.link ?? "#"} className={`block rounded-lg p-2 text-sm hover:bg-card ${n.readAt ? "text-mut" : "font-semibold"}`}>
                  {n.title}
                  {n.body && <span className="block text-xs font-normal">{n.body}</span>}
                  <span className="block text-xs font-normal text-mut">{ago(n.createdAt, t)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
