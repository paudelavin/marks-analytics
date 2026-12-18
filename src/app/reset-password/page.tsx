import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { db } from "@/lib/db";
import { sha256 } from "@/lib/auth/session";
import { ResetForm } from "./reset-form";
import { getT } from "@/lib/i18n/server";

export default async function Page({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  const t = typeof token === "string" ? token : "";
  const row = t ? await db.passwordResetToken.findUnique({ where: { id: await sha256(t) } }) : null;
  const tr = await getT();
  const valid = !!row && !row.usedAt && row.expiresAt > new Date();
  return (
    <AuthFrame tab="login">
      <h2 className="mb-4 text-xl font-bold">{tr("Choose a new password")}</h2>
      {valid ? (
        <ResetForm token={t} />
      ) : (
        <p className="rounded-lg bg-acc/10 px-3 py-3 text-sm text-acc">{tr("This link has expired or was already used.")} <Link href="/forgot-password" className="font-semibold underline">{tr("Ask for a new one")}</Link>.</p>
      )}
    </AuthFrame>
  );
}
