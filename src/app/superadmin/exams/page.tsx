import { ExamsTable } from "@/components/exams-table";

export default async function Page({ searchParams }: PageProps<"/superadmin/exams">) {
  const sp = await searchParams;
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Exams</h1>
        <p className="text-sm text-mut">Every exam set by every school and independent teacher, newest first. You see exactly what each school sees, published or not.</p>
      </div>
      <ExamsTable scope={{}} sp={sp} hrefFor={(id) => `/superadmin/exams/${id}`} showAccount />
    </div>
  );
}
