import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// One client per server process (reused across hot reloads in development).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  // On Vercel, Prisma Postgres also provides a pooled URL, which suits serverless functions best.
  const connectionString = process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
