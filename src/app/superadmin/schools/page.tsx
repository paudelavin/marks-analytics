import { AccountsList } from "../accounts/accounts-list";

export default async function Page({ searchParams }: PageProps<"/superadmin/schools">) {
  const { q } = await searchParams;
  return <AccountsList type="SCHOOL" q={typeof q === "string" ? q.trim() : ""} />;
}
