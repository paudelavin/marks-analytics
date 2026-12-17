import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { emailEnabled } from "@/lib/email";
import { ForgotForm } from "./forgot-form";

export default function Page() {
  return (
    <AuthFrame tab="login">
      <h2 className="mb-2 text-xl font-bold">Forgot your password?</h2>
      {emailEnabled() ? (
        <>
          <p className="mb-4 text-sm text-mut">Enter your email and we&apos;ll send you a link to choose a new password.</p>
          <ForgotForm />
        </>
      ) : (
        <p className="mb-4 text-sm">Ask your school admin or teacher to reset your password. They can set a new one for you in a minute. Schools and independent teachers can ask the Marks Analytics team.</p>
      )}
      <p className="mt-4 text-center text-sm"><Link href="/login" className="font-semibold text-pri hover:underline">Back to log in</Link></p>
    </AuthFrame>
  );
}
