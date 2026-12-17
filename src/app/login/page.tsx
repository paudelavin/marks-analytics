import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const { next } = await searchParams;

  return (
    <main className="grid min-h-screen place-items-center bg-card px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-hd text-lg font-bold text-white">MA</div>
          <h1 className="text-xl font-bold">Marks Based Analytics</h1>
          <p className="text-sm text-mut">अंकमा आधारित विश्लेषण</p>
        </div>
        <div className="card bg-bg p-6 shadow-sm">
          <LoginForm next={typeof next === "string" ? next : undefined} />
        </div>
        <p className="mt-4 text-center text-sm text-mut">
          New school or teacher? Sign-up opens in the next release.
        </p>
      </div>
    </main>
  );
}
