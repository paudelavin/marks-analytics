"use client";

import { useRouter } from "next/navigation";

export function StudentPicker({ value, options }: { value: string; options: { id: string; label: string; href: string }[] }) {
  const router = useRouter();
  return (
    <div className="mt-4 max-w-md">
      <label className="label" htmlFor="student-pick">Student</label>
      <select id="student-pick" className="input" value={value} onChange={(e) => router.push(options.find((o) => o.id === e.target.value)!.href, { scroll: false })}>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </div>
  );
}
