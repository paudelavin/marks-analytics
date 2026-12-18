import Link from "next/link";
import { ContactBlock, LegalPage } from "@/components/site/legal";

export const metadata = { title: "Privacy policy · Ankada" };

export default function Page() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="What information Ankada keeps, why, who can see it, and how to have it corrected or deleted."
      sections={[
        ["Who we are", <>
          <p>Ankada (&ldquo;Ankada&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) is a web service that turns question-level exam marks into diagnostic reports for schools, teachers and students in Nepal. It is run from Budhanilkantha-13, Kathmandu, Nepal.</p>
          <p>A school or independent teacher that signs up (an &ldquo;account&rdquo;) decides which students and teachers to add and which exams to enter. For that information, the account is responsible for having the right to share it with us, and we process it on the account&rsquo;s behalf.</p>
        </>],
        ["Information we keep", <>
          <ul>
            <li><b>Account details:</b> the school or teacher&rsquo;s name, email, phone number and place.</li>
            <li><b>People added by an account:</b> names, email addresses, roll numbers, student IDs, grade and section of students, and the teachers&rsquo; names, emails and assigned sections and subjects.</li>
            <li><b>Exam information:</b> uploaded question papers, question details (full marks, chapter, demand, type, thinking level), each student&rsquo;s marks, the reports made from them, and any notes a teacher adds to a report.</li>
            <li><b>Sign-in information:</b> passwords are stored only as one-way hashes, so nobody at Ankada can read them. We also keep sign-in sessions and password-reset requests.</li>
            <li><b>Messages</b> you send through the contact form.</li>
            <li><b>Activity records</b> such as when a password was changed or a licence was granted, to keep the service secure.</li>
          </ul>
          <p>We do not collect payment card details, and we do not use advertising or tracking cookies.</p>
        </>],
        ["How we use it", <>
          <ul>
            <li>To run the service: sign-in, exams, marks, reports, progress and analytics.</li>
            <li>To show each person only what their role allows (see section 4).</li>
            <li>To send service messages, such as password resets and licence reminders.</li>
            <li>To answer your questions and keep the service secure and working.</li>
          </ul>
          <p>We do not sell personal information, and we do not use students&rsquo; information for advertising.</p>
        </>],
        ["Who can see what", <>
          <ul>
            <li><b>Students</b> see their own exams, and only the reports a teacher has published to them.</li>
            <li><b>Teachers</b> see only the grades, sections and subjects they are assigned to.</li>
            <li><b>School admins</b> see all teachers, students, exams and reports in their school.</li>
            <li><b>Ankada&rsquo;s administrator</b> can view accounts to provide support, manage licences and keep the service running.</li>
          </ul>
        </>],
        ["Service providers", <>
          <p>We use a small number of providers to host and run Ankada. They process data only to provide their service to us:</p>
          <ul>
            <li><b>Vercel</b> (website hosting) and <b>Prisma Postgres</b> (database). Both run in Singapore.</li>
            <li><b>GitHub</b>, which stores the code and our private, encrypted database backups.</li>
            <li>An <b>email delivery service</b>, used only to send service emails.</li>
          </ul>
          <p>This means your information is stored outside Nepal. We choose providers that protect data with industry-standard security.</p>
        </>],
        ["Cookies", <>
          <p>We use one essential cookie that keeps you signed in. It is removed when you log out or when the session ends. We do not use analytics, advertising or third-party tracking cookies.</p>
        </>],
        ["How long we keep it", <>
          <p>We keep an account&rsquo;s information while the account exists. When a licence ends or is cancelled, nothing is deleted: past exams and reports stay available so the school can still use them.</p>
          <p>The account owner can ask us to delete the account and all its information at any time. We then delete it from the live service within 30 days, and it disappears from backups when those expire, within a further 30 days.</p>
        </>],
        ["Children and students", <>
          <p>Most students are under 18. Student accounts are created by their school or teacher, not by the students themselves. The school or teacher is responsible for informing students and their parents or guardians, and for getting any consent needed, before adding them.</p>
          <p>Parents or guardians who have a question about a student&rsquo;s information should contact the school first. They can also contact us directly.</p>
        </>],
        ["Security", <>
          <ul>
            <li>All connections use encryption (HTTPS).</li>
            <li>Passwords are stored only as hashes, and are never emailed or shown to anyone.</li>
            <li>Each school&rsquo;s data is kept separate, and every page checks the user&rsquo;s role before showing anything.</li>
            <li>Regular backups are kept so data can be recovered after a problem.</li>
          </ul>
          <p>No system is completely secure. If a breach affects your information, we will tell the affected accounts without undue delay.</p>
        </>],
        ["Your rights", <>
          <p>In line with Nepal&rsquo;s Individual Privacy Act, 2075 (2018), you can ask to see the information we hold about you, to have it corrected, or to have it deleted. Students and teachers should usually ask their school first, because the school manages their records. You can also contact us directly using the details below.</p>
        </>],
        ["Changes to this policy", <>
          <p>If we change this policy, we will update the date at the top. If the changes are significant, we will also tell account owners by email or in the app.</p>
        </>],
        ["Contact", <>
          <p>For questions about privacy, or to ask for your information to be corrected or deleted:</p>
          <ContactBlock />
          <p>See also our <Link href="/terms" className="font-semibold text-pri hover:underline">Terms of use</Link>.</p>
        </>],
      ]}
    />
  );
}
