import { readRange } from "@/lib/date-range";
import { AccountsList } from "../accounts/accounts-list";

export default async function Page({ searchParams }: PageProps<"/superadmin/schools">) {
  const sp = await searchParams;
  return <AccountsList type="SCHOOL" q={typeof sp.q === "string" ? sp.q.trim() : ""} range={readRange(sp)} />;
}
