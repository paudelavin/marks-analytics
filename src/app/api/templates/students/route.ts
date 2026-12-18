import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

/** The Excel template for bulk student upload: Name, Roll no, Email, Password. */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) return new Response("Log in first.", { status: 401 });
  await audit(me.id, "STUDENT_TEMPLATE_DOWNLOAD", "User", me.id);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Students");
  ws.columns = [
    { header: "Name", width: 28 },
    { header: "Roll no", width: 10 },
    { header: "Email", width: 32 },
    { header: "Password", width: 18 },
  ];
  ws.getRow(1).font = { bold: true };
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="students-template.xlsx"',
    },
  });
}
