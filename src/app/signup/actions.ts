"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { after } from "next/server";
import { appUrl, sendEmail } from "@/lib/email";
import { audit, logged } from "@/lib/audit";

const Base = z.object({
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
  confirm: z.string(),
});
const SchoolSchema = Base.extend({
  as: z.literal("school"),
  name: z.string().trim().min(2, "Enter the school name.").max(160),
  place: z.string().trim().min(2, "Enter the address (city or district).").max(160),
  contactPerson: z.string().trim().min(2, "Enter a contact person.").max(120),
});
const TeacherSchema = Base.extend({
  as: z.literal("teacher"),
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  place: z.string().trim().max(160).optional(),
});
const SignupSchema = z
  .discriminatedUnion("as", [SchoolSchema, TeacherSchema])
  .refine((d) => d.password === d.confirm, { message: "Passwords do not match.", path: ["confirm"] });

export type SignupState = { error?: string; values?: Record<string, string> };

async function signup__run(_prev: SignupState, formData: FormData): Promise<SignupState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  // Echo typed values back on error, never the passwords.
  const values = Object.fromEntries(Object.entries(raw).filter(([k]) => k !== "password" && k !== "confirm"));
  const parsed = SignupSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;

  if (await db.user.findUnique({ where: { email: d.email } })) {
    return { error: "An account with this email already exists. Log in instead.", values };
  }

  const passwordHash = await hashPassword(d.password);
  const user = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { email: d.email, name: d.name, role: d.as === "school" ? "SCHOOL" : "TEACHER", passwordHash },
    });
    const org = await tx.organisation.create({
      data: {
        type: d.as === "school" ? "SCHOOL" : "INDEPENDENT",
        name: d.name,
        place: d.place || null,
        phone: d.phone || null,
        contactPerson: d.as === "school" ? d.contactPerson : null,
        ownerId: user.id,
      },
    });
    await tx.user.update({ where: { id: user.id }, data: { organisationId: org.id } });
    return { ...user, organisationId: org.id };
  });

  await createSession(user.id);
  await audit(user.id, "SIGNUP", "Organisation", user.organisationId ?? user.id, { as: d.as, name: d.name, email: d.email });
  const base = await appUrl();
  after(() =>
    sendEmail({
      to: d.email,
      subject: "Welcome to Ankada",
      lines: [
        `Hello ${d.name},`,
        "Your Ankada account is ready.",
        `Next step: request a licence for the grades you ${d.as === "school" ? "run" : "teach"}. Once it is approved you can create sections, add students${d.as === "school" ? ", onboard teachers" : ""} and start creating exams.`,
      ],
      action: { label: "Open Ankada", url: `${base}/login` },
    }),
  );
  redirect(d.as === "school" ? "/school?welcome=1" : "/teacher?welcome=1");
}

// Every action is recorded in the activity log (see lib/audit.ts).
export async function signup(...args: Parameters<typeof signup__run>) {
  return logged("signup", args, () => signup__run(...args));
}
