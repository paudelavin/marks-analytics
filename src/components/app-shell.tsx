import Link from "next/link";
import type { ReactNode } from "react";
import type { CurrentUser } from "@/lib/auth/session";
import { logout } from "@/app/login/actions";
import { NavLinks, type NavItem } from "./nav-links";
import { NotificationBell } from "./notification-bell";
import { getT } from "@/lib/i18n/server";
import { LangSwitch } from "./lang-switch";
import { db } from "@/lib/db";
import { userPhotoUrl } from "@/lib/photos";

const HOME = { SUPERADMIN: "/superadmin", SCHOOL: "/school", TEACHER: "/teacher", STUDENT: "/student" } as const;

const ROLE_LABEL: Record<CurrentUser["role"], string> = {
  SUPERADMIN: "Superadmin",
  SCHOOL: "School admin",
  TEACHER: "Teacher",
  STUDENT: "Student",
};

export async function AppShell({ user, nav, children }: { user: CurrentUser; nav: NavItem[]; children: ReactNode }) {
  const t = await getT();
  const photo = await db.userPhoto.findUnique({ where: { userId: user.id }, select: { updatedAt: true } });
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-hd text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <Link href={HOME[user.role]} className="flex items-center gap-2 font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-white p-1"><img src="/logo-mark.png" alt="" className="h-full w-full object-contain" /></span>
            <span className="hidden leading-none sm:block">Ankada<small className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wider text-white/70">Marks Insights</small></span>
          </Link>
          <div className="ml-auto flex items-center gap-3 text-sm">
            {user.role !== "SUPERADMIN" && <LangSwitch dark />}
            <NotificationBell userId={user.id} />
            <Link href="/account" title={t("My account: profile and password")} className="flex items-center gap-2 rounded-lg px-2 py-1 text-right leading-tight hover:bg-white/10">
              <span>
                <span className="block font-semibold">{user.name}</span>
                <span className="block text-white/70">{t(ROLE_LABEL[user.role])}{user.schoolName && user.role !== "SCHOOL" && ` · ${user.schoolName}`}</span>
              </span>
              <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white/20 font-bold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {photo ? <img src={userPhotoUrl(user.id, photo.updatedAt)} alt="" className="h-full w-full object-cover" /> : user.name.trim().charAt(0).toUpperCase()}
              </span>
            </Link>
            <form action={logout}>
              <button className="rounded-lg border border-white/30 px-3 py-1.5 font-semibold hover:bg-white/10">{t("Log out")}</button>
            </form>
          </div>
        </div>
        {nav.length > 0 && (
          <div className="mx-auto max-w-7xl px-4">
            <NavLinks items={nav.map((n) => ({ ...n, label: t(n.label) }))} />
          </div>
        )}
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
