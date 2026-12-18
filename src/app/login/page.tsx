import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { getCurrentUser } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { LoginForm } from "./login-form";
import { getT } from "@/lib/i18n/server";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const { next, reset } = await searchParams;
  const t = await getT();

  return (
    <AuthFrame tab="login">
      <h2 className="mb-4 text-xl font-bold">{t("Log in")}</h2>
      {reset === "1" && <p role="status" className="mb-4 rounded-lg bg-b4/10 px-3 py-2 text-sm font-semibold text-b4">{t("Your password was changed. Log in with the new one.")}</p>}
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </AuthFrame>
  );
}
