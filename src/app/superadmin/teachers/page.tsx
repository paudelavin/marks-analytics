import { AccountsList } from "../accounts/accounts-list";

export default async function Page({ searchParams }: PageProps<"/superadmin/teachers">) {
  const { q } = await searchParams;
  return <AccountsList type="INDEPENDENT" q={typeof q === "string" ? q.trim() : ""} />;
}
