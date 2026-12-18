import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import type { Prisma } from "@/generated/prisma/client";

/**
 * The activity log (superadmin › Activity log). Every record notes who did what, to what,
 * whether it worked, and where from. Logging never breaks the action it records.
 */

/** Set while a logged server action runs, so it knows whether the action wrote its own record. */
const scope = new AsyncLocalStorage<{ wrote: boolean }>();

async function requestInfo() {
  try {
    const h = await headers();
    const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0].trim() || null;
    const path = h.get("x-pathname") ?? (() => { try { return new URL(h.get("referer") ?? "").pathname; } catch { return null; } })();
    return { ip, userAgent: h.get("user-agent")?.slice(0, 300) ?? null, path };
  } catch {
    return { ip: null, userAgent: null, path: null }; // outside a request (seed, cron)
  }
}

async function actorInfo(actorId: string | null) {
  if (!actorId) return { organisationId: null, role: null };
  try {
    const me = await getCurrentUser();
    if (me?.id === actorId) return { organisationId: me.organisationId, role: me.role };
  } catch { /* outside a request */ }
  const u = await db.user.findUnique({ where: { id: actorId }, select: { organisationId: true, role: true } });
  return { organisationId: u?.organisationId ?? null, role: u?.role ?? null };
}

export async function audit(
  actorId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  details?: Prisma.InputJsonValue,
  opts: { outcome?: "SUCCESS" | "FAILED"; organisationId?: string | null; path?: string | null } = {},
) {
  const s = scope.getStore();
  if (s) s.wrote = true;
  try {
    const [req, who] = await Promise.all([requestInfo(), actorInfo(actorId)]);
    await db.auditLog.create({
      data: {
        actorId, action, entityType, entityId, details,
        outcome: opts.outcome ?? "SUCCESS",
        organisationId: opts.organisationId !== undefined ? opts.organisationId : who.organisationId,
        role: who.role,
        ip: req.ip, userAgent: req.userAgent, path: opts.path ?? req.path,
      },
    });
  } catch (e) {
    console.error("activity log write failed", action, e);
  }
}

const SECRET = /pass|token|secret/i;

/** A safe summary of an action's inputs: form fields without passwords, tokens or file contents. */
function summarise(args: unknown[]): Prisma.InputJsonValue {
  const one = (a: unknown): Prisma.InputJsonValue | null => {
    if (a instanceof FormData) {
      const out: Record<string, string> = {};
      for (const [k, v] of a.entries()) {
        if (k.startsWith("$ACTION")) continue;
        out[k] = SECRET.test(k) ? "•••" : typeof v === "string" ? v.slice(0, 200) : `file: ${v.name} (${v.size} bytes)`;
      }
      return out;
    }
    if (a == null || typeof a === "function") return null;
    if (typeof a === "string") return a.slice(0, 200);
    if (typeof a === "number" || typeof a === "boolean") return a;
    try {
      const json = JSON.stringify(a, (k, v) => (SECRET.test(k) ? "•••" : v));
      return json.length > 1500 ? `${json.slice(0, 1500)}…` : JSON.parse(json);
    } catch { return "[data]"; }
  };
  return args.map(one).filter((x) => x !== null && !(typeof x === "object" && !Array.isArray(x) && Object.keys(x).length === 0)) as Prisma.InputJsonValue;
}

const isNextControl = (e: unknown) => {
  const d = (e as { digest?: unknown } | null)?.digest;
  return typeof d === "string" && /^NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR)/.test(d);
};

/** The error text in an action's result, if it reports a failure. */
function failureOf(r: unknown): string | null {
  if (!r || typeof r !== "object") return null;
  const o = r as { ok?: unknown; error?: unknown };
  if (o.ok === false || (typeof o.error === "string" && o.error)) return typeof o.error === "string" ? o.error : "Failed";
  return null;
}

/**
 * Runs a server action and records it: failures always (with the error), and successes when the
 * action did not write its own, more specific record.
 */
export async function logged<R>(name: string, args: unknown[], run: () => Promise<R>): Promise<R> {
  const store = { wrote: false };
  const record = async (outcome: "SUCCESS" | "FAILED", error?: string) => {
    let actorId: string | null = null;
    try { actorId = (await getCurrentUser())?.id ?? null; } catch { /* no request */ }
    const details = { input: summarise(args), ...(error && { error: error.slice(0, 500) }) } as Prisma.InputJsonValue;
    await scope.exit(() => audit(actorId, name, "Action", "-", details, { outcome }));
  };
  try {
    const r = await scope.run(store, run);
    const err = failureOf(r);
    if (err) await record("FAILED", err);
    else if (!store.wrote) await record("SUCCESS");
    return r;
  } catch (e) {
    if (isNextControl(e)) {
      if (!store.wrote) await record("SUCCESS");
    } else {
      await record("FAILED", e instanceof Error ? e.message : String(e));
    }
    throw e;
  }
}
