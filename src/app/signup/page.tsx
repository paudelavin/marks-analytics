import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { getCurrentUser } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { SignupForm } from "./signup-form";
import { getT } from "@/lib/i18n/server";

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const { as } = await searchParams;
  const t = await getT();

  return (
    <AuthFrame tab="signup">
      {as === "school" || as === "teacher" ? (
        <>
          <Link href="/signup" className="text-sm font-semibold text-pri hover:underline">‹ {t("Back")}</Link>
          <h2 className="mb-4 mt-2 text-xl font-bold">{t(as === "school" ? "Sign up as a school" : "Sign up as a teacher")}</h2>
          <SignupForm as={as} />
        </>
      ) : (
        <>
          <h2 className="text-xl font-bold">{t("Create an account")}</h2>
          <p className="mb-4 mt-1 text-sm text-mut">{t("Who is signing up?")}</p>
          <div className="space-y-3">
            <Link href="/signup?as=school" className="block rounded-xl border border-line p-4 hover:border-pri hover:bg-card">
              <b className="block">{t("Sign up as a school")}</b>
              <span className="text-sm text-mut">{t("Manage grades, sections, teachers and students for your whole school.")}</span>
            </Link>
            <Link href="/signup?as=teacher" className="block rounded-xl border border-line p-4 hover:border-pri hover:bg-card">
              <b className="block">{t("Sign up as a teacher")}</b>
              <span className="text-sm text-mut">{t("For a teacher buying on their own, with their own students and classes.")}</span>
            </Link>
          </div>
        </>
      )}
    </AuthFrame>
  );
}
