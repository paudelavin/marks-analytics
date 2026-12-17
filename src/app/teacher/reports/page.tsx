import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  return (
    <ComingSoon title="Reports" phase={4}>
      <p className="mt-2 text-sm text-mut">Marks you save now are kept, and their reports will appear here.</p>
    </ComingSoon>
  );
}
