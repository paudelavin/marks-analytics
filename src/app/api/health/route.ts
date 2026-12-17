import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

/** Superadmin-only speed check: where the app runs, which database it uses, and how long a database round trip takes. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "SUPERADMIN") return new Response("Not found", { status: 404 });
  const times: number[] = [];
  for (let i = 0; i < 5; i++) {
    const t = performance.now();
    await db.$queryRaw`SELECT 1`;
    times.push(Math.round(performance.now() - t));
  }
  const sorted = [...times].sort((a, b) => a - b);
  const median = sorted[2];
  return Response.json({
    appRegion: process.env.VERCEL_REGION ?? "local",
    database: process.env.SG_DATABASE_URL || process.env.SG_DATABASE_URL_POOLED ? "SG (new)" : "default (DATABASE_URL)",
    roundTripMs: times,
    medianMs: median,
    verdict: median < 30 ? "fast: database is close to the app" : median < 100 ? "ok" : "slow: database is far from the app",
  });
}
