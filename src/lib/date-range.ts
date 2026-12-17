// Date filters ("from" and "to" as YYYY-MM-DD), read as whole days in Nepal time.

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown) => (typeof v === "string" && DAY.test(v) ? v : "");

export type DateRange = { from: string; to: string; gte?: Date; lt?: Date };

export function readRange(sp: Record<string, string | string[] | undefined>): DateRange {
  const from = str(sp.from), to = str(sp.to);
  const gte = from ? new Date(`${from}T00:00:00+05:45`) : undefined;
  const lt = to ? new Date(new Date(`${to}T00:00:00+05:45`).getTime() + 864e5) : undefined;
  return { from, to, gte, lt };
}

/** A Prisma date filter, or undefined when no dates are chosen. */
export function rangeWhere(r: DateRange) {
  return r.gte || r.lt ? { ...(r.gte && { gte: r.gte }), ...(r.lt && { lt: r.lt }) } : undefined;
}

export function inRange(d: Date, r: DateRange) {
  return (!r.gte || d >= r.gte) && (!r.lt || d < r.lt);
}
