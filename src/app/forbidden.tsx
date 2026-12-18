import Link from "next/link";

export default function Forbidden() {
  return (
    <main className="grid min-h-screen place-items-center px-4 text-center">
      <div>
        <h1 className="text-2xl font-bold">You don&apos;t have access to this page</h1>
        <p className="mt-2 text-mut">It belongs to a different kind of account.</p>
        <Link href="/login" className="btn-primary mt-4">Go to my dashboard</Link>
      </div>
    </main>
  );
}
