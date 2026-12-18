import Link from "next/link";
import { ContactBlock, LegalPage } from "@/components/site/legal";

export const metadata = { title: "Terms of use · Ankada" };

export default function Page() {
  return (
    <LegalPage
      title="Terms of use"
      intro="The rules for using Ankada. By signing up or using the service, you agree to them."
      sections={[
        ["About these terms", <>
          <p>These terms are an agreement between Ankada (&ldquo;we&rdquo;, &ldquo;us&rdquo;) and the school or independent teacher that signs up (the &ldquo;account&rdquo;), and they also apply to everyone the account adds, such as teachers and students. If you sign up on behalf of a school, you confirm that you are allowed to accept these terms for it.</p>
        </>],
        ["Accounts and sign-in", <>
          <ul>
            <li>Give correct details when you sign up, and keep them up to date.</li>
            <li>Keep passwords private. Each person should use only their own login.</li>
            <li>The account is responsible for the teachers and students it adds, and for what happens under its logins.</li>
            <li>Tell us straight away if you think a login has been misused.</li>
          </ul>
        </>],
        ["Licences", <>
          <ul>
            <li>A licence covers one grade for 1, 3, 6 or 12 months. It starts on the day we grant it.</li>
            <li>We can approve or decline a licence request, and we will give a reason if we decline.</li>
            <li>When a licence ends or is cancelled, no data is deleted and users can still log in and see past exams and reports. Only new exam work for that grade stops until the licence is renewed.</li>
            <li>Prices and payment terms are agreed separately with each account.</li>
          </ul>
        </>],
        ["Your data", <>
          <p>The school or teacher owns the information it adds, including student lists, question papers, marks and notes. You give us permission to store and process it only to provide the service to you. Our <Link href="/privacy" className="font-semibold text-pri hover:underline">Privacy policy</Link> explains how we handle it.</p>
          <p>You confirm that you have the right to add this information, and that you have informed students and their parents or guardians, and got any consent needed.</p>
        </>],
        ["Acceptable use", <>
          <p>Do not:</p>
          <ul>
            <li>try to see data you are not allowed to see, or get into another account;</li>
            <li>upload anything unlawful, harmful, or that you have no right to share;</li>
            <li>interfere with the service, overload it, or try to break its security;</li>
            <li>copy, resell or rebuild the service without our written permission.</li>
          </ul>
        </>],
        ["Reports and results", <>
          <p>Reports are calculated from the marks and question details that teachers enter, using the rules shown in each report (for example, CDC letter grades). They are a learning aid. They are not official board or school results, and their accuracy depends on the information entered.</p>
        </>],
        ["Our service", <>
          <p>We work to keep Ankada available, secure and backed up, but we cannot promise it will always be free of errors or interruptions. We may improve or change features over time, and we will give notice of changes that significantly affect how you use the service.</p>
          <p>The Ankada software, design, name and logo belong to Ankada.</p>
        </>],
        ["Suspension and closing an account", <>
          <p>We may suspend access if these terms are seriously broken or if needed to protect the service or its users. Where we can, we will warn you first.</p>
          <p>You can ask us to close your account and delete its data at any time, as described in the privacy policy.</p>
        </>],
        ["Liability", <>
          <p>As far as the law allows, we are not liable for indirect losses or for decisions made using the reports. Our total liability for any claim is limited to the amount the account paid us in the 12 months before the claim.</p>
        </>],
        ["Changes to these terms", <>
          <p>We may update these terms. We will change the date at the top and, for significant changes, tell account owners by email or in the app. If you keep using Ankada after a change, you accept the new terms.</p>
        </>],
        ["Law and disputes", <>
          <p>These terms are governed by the laws of Nepal. We will first try to settle any disagreement by talking it through. If that fails, the courts of Kathmandu will decide.</p>
        </>],
        ["Contact", <ContactBlock key="c" />],
      ]}
    />
  );
}
