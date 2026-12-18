import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { emailEnabled } from "@/lib/email";
import { ForgotForm } from "./forgot-form";
import { getT } from "@/lib/i18n/server";

export default async function Page() {
  const t = await getT();
  return (
    <AuthFrame tab="login">
      <h2 className="mb-2 text-xl font-bold">{t("Forgot your password?")}</h2>
      {emailEnabled() ? (
        <>
          <p className="mb-4 text-sm text-mut">{t("Enter your email and we'll send you a link to choose a new password.")}</p>
          <ForgotForm />
        </>
      ) : (
        <p className="mb-4 text-sm">{t("Ask your school admin or teacher to reset your password. They can set a new one for you in a minute. Schools and independent teachers can ask the Ankada team.")}</p>
      )}
      <p className="mt-4 text-center text-sm"><Link href="/login" className="font-semibold text-pri hover:underline">{t("Back to log in")}</Link></p>
    </AuthFrame>
  );
}
