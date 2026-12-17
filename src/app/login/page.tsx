import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth-frame";
import { getCurrentUser } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const { next, reset } = await searchParams;

  return (
    <AuthFrame tab="login">
      <h2 className="mb-4 text-xl font-bold">Log in <span className="text-base font-normal text-mut">लग इन</span></h2>
      {reset === "1" && <p role="status" className="mb-4 rounded-lg bg-b4/10 px-3 py-2 text-sm font-semibold text-b4">Your password was changed. Log in with the new one.</p>}
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </AuthFrame>
  );
}
