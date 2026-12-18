import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { readRange, rangeWhere, type DateRange } from "@/lib/date-range";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Groups for the activity log filter, matched against each record's action code. */
export const CATEGORIES: [key: string, label: string, test: RegExp][] = [
  ["signin", "Sign-in and passwords", /^(LOGIN|LOGOUT|login|logout|PASSWORD_|requestReset|resetWithToken|changeOwnPassword|superadminResetPassword|resetMemberPassword)/],
  ["signup", "Sign-up and account details", /^(SIGNUP|signup|ORG_UPDATE|updateOrgDetails|PHOTO_|LOGO_|REPORT_NAME_SET|uploadMyPhoto|removeMyPhoto|uploadOrgLogo|removeOrgLogo|saveReportName|EMAIL_STUDENTS_SET|setEmailStudents)/],
  ["people", "Sections, students and teachers", /^(SECTION_|STUDENT_|TEACHER_|createSection|renameSection|deleteSection|addStudent|previewStudentFile|importStudents|removeStudent|updateStudent|addTeacher|toggleTeacher|removeTeacher|updateTeacher)/],
  ["exams", "Exams and marks", /^(EXAM_|MARKS_|PAPER_VIEW|saveDetails|saveNumbering|saveQuestion|confirmQuestions|saveMarks|readMarksFile|deleteExam)/],
  ["reports", "Reports", /^(REPORT_|publishReports|updateNote|unpublishReports)/],
  ["licences", "Licences", /^(LICENCE_|requestLicence|approveRequest|rejectRequest|cancelLicences)/],
  ["master", "Master data", /^(MASTER_|SUBJECT_TAG|SUBJECTS_REMOVE|CURRICULUM|QTYPES|CHAPTERS_RESTORE|saveItem|deleteItem|setSubjectTag)/],
  ["messages", "Messages and notifications", /^(sendContact|setMessageRead|markAllRead)/],
  ["pages", "Page visits", /^PAGE_VIEW$/],
];

/** Every action code seen so far in a category, so the filter can use an exact list. */
async function actionsIn(key: string) {
  const cat = CATEGORIES.find((c) => c[0] === key);
  if (!cat && key !== "other") return null;
  const all = await db.auditLog.findMany({ distinct: ["action"], select: { action: true } });
  const known = all.map((a) => a.action);
  if (key === "other") return known.filter((a) => !CATEGORIES.some((c) => c[2].test(a)));
  return known.filter((a) => cat![2].test(a));
}

export function categoryOf(action: string) {
  return CATEGORIES.find((c) => c[2].test(action))?.[1] ?? "Other";
}

const LABELS: Record<string, string> = {
  LOGIN: "Logged in", login: "Log-in attempt", LOGOUT: "Logged out", logout: "Logged out",
  SIGNUP: "Signed up", signup: "Sign-up attempt",
  PAGE_VIEW: "Visited a page", PAPER_VIEW: "Opened a question paper",
  REPORT_PDF: "Downloaded a report PDF", REPORT_PDF_ALL: "Downloaded all reports as one PDF",
  REPORT_PUBLISH: "Published reports", REPORT_UNPUBLISH: "Unpublished reports",
  EXAM_CREATE: "Created an exam", EXAM_NUMBERING: "Set question numbering", EXAM_CONFIRM: "Confirmed the questions",
  EXAM_DELETE: "Deleted an exam", MARKS_SAVE: "Saved marks", MARKS_TEMPLATE_DOWNLOAD: "Downloaded the marks sheet",
  STUDENT_TEMPLATE_DOWNLOAD: "Downloaded the student upload template",
  PASSWORD_CHANGE: "Changed own password", PASSWORD_RESET: "Reset someone's password", PASSWORD_RESET_LINK: "Reset password with an email link",
  LICENCE_REQUEST: "Requested a licence", LICENCE_APPROVE: "Approved a licence", LICENCE_REJECT: "Rejected a licence request",
  LICENCE_CANCEL: "Cancelled a licence", LICENCE_REMINDERS_RUN: "Daily licence reminders ran",
  SECTION_CREATE: "Created a section", SECTION_DELETE: "Deleted a section",
  STUDENT_ADD: "Added a student", STUDENT_IMPORT: "Imported students from a file", STUDENT_REMOVE: "Removed a student", STUDENT_EDIT: "Edited a student",
  TEACHER_ADD: "Added a teacher", TEACHER_REMOVE: "Removed a teacher", TEACHER_EDIT: "Edited a teacher",
  ORG_UPDATE: "Updated account details", MASTER_CREATE: "Added master data", MASTER_RENAME: "Renamed master data",
  MASTER_DELETE: "Deleted master data", SUBJECT_TAG_SWITCH: "Switched a subject tag",
  requestReset: "Asked for a password reset email", resetWithToken: "Set a new password from an email link",
  changeOwnPassword: "Changed own password", superadminResetPassword: "Reset a password (superadmin)",
  resetMemberPassword: "Reset a member's password", updateOrgDetails: "Updated account details",
  createSection: "Created a section", renameSection: "Renamed a section", deleteSection: "Deleted a section",
  addStudent: "Added a student", previewStudentFile: "Checked a student upload file", importStudents: "Imported students",
  removeStudent: "Removed a student", updateStudent: "Edited a student", addTeacher: "Added a teacher",
  toggleTeacherSection: "Changed a teacher's sections", toggleTeacherSubject: "Changed a teacher's subjects",
  removeTeacher: "Removed a teacher", updateTeacher: "Edited a teacher",
  saveDetails: "Saved exam details", saveNumbering: "Saved question numbering", saveQuestion: "Saved a question",
  confirmQuestions: "Confirmed the questions", saveMarks: "Saved marks", readMarksFile: "Uploaded a marks file", deleteExam: "Deleted an exam",
  publishReports: "Published reports", updateNote: "Edited a report note", unpublishReports: "Unpublished reports",
  requestLicence: "Requested a licence", approveRequest: "Approved a licence", rejectRequest: "Rejected a licence request", cancelLicences: "Cancelled licences",
  saveItem: "Saved master data", deleteItem: "Deleted master data", setSubjectTag: "Switched a subject tag",
  sendContact: "Sent a contact message", setMessageRead: "Marked a contact message", markAllRead: "Marked notifications read",
  setLang: "Changed the language",
  PHOTO_UPLOAD: "Uploaded a profile photo", PHOTO_REMOVE: "Removed their profile photo",
  LOGO_UPLOAD: "Uploaded the report logo", LOGO_REMOVE: "Removed the report logo", REPORT_NAME_SET: "Set the name on reports",
  uploadMyPhoto: "Uploaded a profile photo", removeMyPhoto: "Removed their profile photo",
  uploadOrgLogo: "Uploaded the report logo", removeOrgLogo: "Removed the report logo", saveReportName: "Set the name on reports",
  ACTIVITY_EXPORT: "Downloaded the activity log", EMAILS_SENT: "Emails sent",
  EMAIL_STUDENTS_SET: "Changed the student email setting", setEmailStudents: "Changed the student email setting",
};

export function labelOf(action: string) {
  return LABELS[action] ?? action.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/^./, (c) => c.toUpperCase());
}

export type ActivityFilter = { from: string; to: string; org: string; role: string; cat: string; outcome: string; q: string; range: DateRange };

export function readFilter(sp: SP): ActivityFilter {
  return { from: one(sp.from), to: one(sp.to), org: one(sp.org), role: one(sp.role), cat: one(sp.cat), outcome: one(sp.outcome), q: one(sp.q).trim(), range: readRange(sp) };
}

export async function activityWhere(f: ActivityFilter): Promise<Prisma.AuditLogWhereInput> {
  const and: Prisma.AuditLogWhereInput[] = [];
  const created = rangeWhere(f.range);
  if (created) and.push({ createdAt: created });
  if (f.org) and.push({ organisationId: f.org });
  if (f.role === "GUEST") and.push({ actorId: null });
  else if (f.role) and.push({ role: f.role });
  if (f.outcome === "SUCCESS" || f.outcome === "FAILED") and.push({ outcome: f.outcome });
  if (f.cat === "nopages") and.push({ action: { not: "PAGE_VIEW" } });
  else if (f.cat) and.push({ action: { in: (await actionsIn(f.cat)) ?? [] } });
  if (f.q) {
    const c = { contains: f.q, mode: "insensitive" as const };
    and.push({ OR: [
      { action: c }, { entityId: c }, { ip: c }, { path: c },
      { actor: { is: { OR: [{ name: c }, { email: c }] } } },
      ...Object.entries(LABELS).filter(([, l]) => l.toLowerCase().includes(f.q.toLowerCase())).map(([a]) => ({ action: a })),
    ] });
  }
  return and.length ? { AND: and } : {};
}

/** "Chrome on Windows" from a user-agent string. */
export function deviceOf(ua: string | null) {
  if (!ua) return "";
  const b = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : /curl|bot|vercel/i.test(ua) ? "Automated" : "Browser";
  const o = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return o ? `${b} on ${o}` : b;
}

export function npTime(d: Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(d);
}

/** The moment `hours` ago (kept out of components so render stays pure). */
export function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 3600e3);
}
