import Link from "next/link";
import { CONTACT, PageHero } from "@/components/site/parts";
import { ContactForm } from "./contact-form";
import { getT } from "@/lib/i18n/server";

export const metadata = { title: "Contact us · Ankada" };

export default async function Page() {
  const t = await getT();
  return (
    <>
      <PageHero title={t("Contact us")} intro={t("Want a demo for your school, a price for your grades, or help with your account? Send us a message.")} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 lg:grid-cols-[1fr_20rem]">
        <ContactForm />
        <aside className="space-y-4">
          <div className="rounded-2xl border border-line p-5">
            <h2 className="font-bold">{t("Reach us directly")}</h2>
            <ul className="mt-2 space-y-2 text-sm">
              <li>📞 <a href={CONTACT.phoneHref} className="font-semibold text-pri hover:underline">{CONTACT.phone}</a></li>
              <li>✉️ <a href={`mailto:${CONTACT.email}`} className="font-semibold text-pri hover:underline">{CONTACT.email}</a></li>
              <li>📍 {t(CONTACT.address)}</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <h2 className="font-bold">{t("What happens next")}</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-mut">
              <li>{t("We read your message, usually the same day.")}</li>
              <li>{t("We reply by email or phone to answer questions or set up a demo.")}</li>
              <li>{t("When you're ready, sign up and request a licence for your grades.")}</li>
            </ol>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <h2 className="font-bold">{t("Already using Ankada?")}</h2>
            <p className="mt-1 text-sm text-mut">{t("Students and teachers: for a password reset, ask your school admin first. It takes them a minute.")}</p>
            <Link href="/login" className="btn-ghost mt-3">{t("Log in")}</Link>
          </div>
        </aside>
      </div>
    </>
  );
}
