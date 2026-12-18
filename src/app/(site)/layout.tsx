import Link from "next/link";
import { CONTACT } from "@/components/site/parts";
import { getCurrentUser } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { getT } from "@/lib/i18n/server";
import { LangSwitch } from "@/components/lang-switch";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/features", label: "Features" },
  { href: "/courses", label: "Courses" },
  { href: "/contact", label: "Contact us" },
] as const;

/** Public pages: header with the menu and Log in / Sign up (or Dashboard when logged in), and a footer. */
export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  const t = await getT();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-4">
          <Link href="/" className="flex items-center gap-2 font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mark.png" alt="" className="h-9 w-9 object-contain" />
            <span className="whitespace-nowrap text-base leading-none sm:text-lg">Ankada<small className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wider text-pri">Marks Insights</small></span>
          </Link>
          <nav className="ml-6 hidden gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-sm font-semibold text-mut hover:bg-card hover:text-ink">{t(n.label)}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <LangSwitch />
            {user ? (
              <Link href={homeFor(user.role)} className="btn-primary">{t("Go to dashboard")}</Link>
            ) : (
              <>
                <Link href="/login" className="btn-ghost whitespace-nowrap">{t("Log in")}</Link>
                <Link href="/signup" className="btn-primary whitespace-nowrap">{t("Sign up")}</Link>
              </>
            )}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 md:hidden" aria-label="Main (mobile)">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold text-mut hover:bg-card">{t(n.label)}</Link>
          ))}
        </nav>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 font-bold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-mark.png" alt="" className="h-8 w-8 object-contain" />
              <span className="leading-none">Ankada<small className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wider text-pri">Marks Insights</small></span>
            </div>
            <p className="mt-2 text-sm text-mut">{t("Question-level marks analysis and CDC-aligned diagnostic reports for schools and teachers in Nepal.")}</p>
            <p className="mt-1 text-sm text-mut">अङ्कमा आधारित विश्लेषण</p>
          </div>
          <div className="text-sm">
            <b className="mb-2 block">{t("Explore")}</b>
            <ul className="space-y-1.5">
              {NAV.map((n) => <li key={n.href}><Link href={n.href} className="text-mut hover:text-ink">{t(n.label)}</Link></li>)}
            </ul>
          </div>
          <div className="text-sm">
            <b className="mb-2 block">{t("Get started")}</b>
            <ul className="space-y-1.5">
              <li><Link href="/signup?as=school" className="text-mut hover:text-ink">{t("Sign up as a school")}</Link></li>
              <li><Link href="/signup?as=teacher" className="text-mut hover:text-ink">{t("Sign up as a teacher")}</Link></li>
              <li><Link href="/login" className="text-mut hover:text-ink">{t("Log in")}</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <b className="mb-2 block">{t("Contact")}</b>
            <ul className="space-y-1.5 text-mut">
              <li><a href={CONTACT.phoneHref} className="hover:text-ink">{CONTACT.phone}</a></li>
              <li><a href={`mailto:${CONTACT.email}`} className="break-all hover:text-ink">{CONTACT.email}</a></li>
              <li>{t(CONTACT.address)}</li>
            </ul>
          </div>
        </div>
        <p className="border-t border-line py-4 text-center text-xs text-mut">
          © {new Date().getFullYear()} {t("Ankada. All rights reserved.")} · <Link href="/privacy" className="hover:text-ink hover:underline">{t("Privacy policy")}</Link> · <Link href="/terms" className="hover:text-ink hover:underline">{t("Terms of use")}</Link>
        </p>
      </footer>
    </div>
  );
}
