import Link from "next/link";
import { CONTACT, PageHero } from "@/components/site/parts";
import { ContactForm } from "./contact-form";

export const metadata = { title: "Contact us · Ankada" };

export default function Page() {
  return (
    <>
      <PageHero title="Contact us" np="सम्पर्क" intro="Want a demo for your school, a price for your grades, or help with your account? Send us a message." />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-[1fr_20rem]">
        <ContactForm />
        <aside className="space-y-4">
          <div className="rounded-2xl border border-line p-5">
            <h2 className="font-bold">Reach us directly</h2>
            <ul className="mt-2 space-y-2 text-sm">
              <li>📞 <a href={CONTACT.phoneHref} className="font-semibold text-pri hover:underline">{CONTACT.phone}</a></li>
              <li>✉️ <a href={`mailto:${CONTACT.email}`} className="font-semibold text-pri hover:underline">{CONTACT.email}</a></li>
              <li>📍 {CONTACT.address}</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <h2 className="font-bold">What happens next</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-mut">
              <li>We read your message, usually the same day.</li>
              <li>We reply by email or phone to answer questions or set up a demo.</li>
              <li>When you&apos;re ready, sign up and request a licence for your grades.</li>
            </ol>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <h2 className="font-bold">Already using Ankada?</h2>
            <p className="mt-1 text-sm text-mut">Students and teachers: for a password reset, ask your school admin first. It takes them a minute.</p>
            <Link href="/login" className="btn-ghost mt-3">Log in</Link>
          </div>
        </aside>
      </div>
    </>
  );
}
