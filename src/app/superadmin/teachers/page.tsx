import { readRange } from "@/lib/date-range";
import { AccountsList } from "../accounts/accounts-list";

export default async function Page({ searchParams }: PageProps<"/superadmin/teachers">) {
  const sp = await searchParams;
  return <AccountsList type="INDEPENDENT" q={typeof sp.q === "string" ? sp.q.trim() : ""} range={readRange(sp)} />;
}
