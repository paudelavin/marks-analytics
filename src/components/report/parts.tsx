import { band, BAND_BG, BAND_BORDER, BAND_SOFT, BAND_TEXT, BANDS, pct, type Band } from "@/lib/report-math";
import { getLang, getT } from "@/lib/i18n/server";

/** A grade pill: "B+ Very good उत्तम", or just "B+" when short. */
export async function BandPill({ b, short }: { b: Band; short?: boolean }) {
  const t = await getT();
  const en = t(b.en);
  return (
    <span className={`inline-flex items-baseline gap-1.5 whitespace-nowrap rounded-full px-3 py-0.5 text-sm font-bold ${BAND_SOFT[b.k]} ${BAND_TEXT[b.k]}`}>
      {b.g}{!short && <span className="font-semibold">{en}</span>}{!short && en !== b.np && <small className="font-medium">{b.np}</small>}
    </span>
  );
}

/** The GPA of a score's letter grade, e.g. "GPA 3.2". */
export async function GradeBadge({ p }: { p: number }) {
  const t = await getT();
  const g = band(p);
  return (
    <span title={t("CDC grade point")} className="inline-flex items-baseline whitespace-nowrap rounded-full border border-line bg-white px-3 py-0.5 text-sm font-bold">
      GPA {g.gpa == null ? "–" : g.gpa.toFixed(1)}
    </span>
  );
}

/** One labelled bar: name, bar, percent, band pill. */
export function BarRow({ label, sub, p, b }: { label: React.ReactNode; sub?: React.ReactNode; p: number; b: Band }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1 border-b border-line py-2.5 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_3.6em_14em]">
      <div className="font-bold leading-tight">{label}{sub && <small className="block font-normal text-mut">{sub}</small>}</div>
      <div className="col-span-3 row-start-2 h-2.5 rounded-full bg-line sm:col-span-1 sm:row-start-auto">
        <div className={`h-2.5 rounded-full ${BAND_BG[b.k]}`} style={{ width: `${Math.max(p, 1.5)}%` }} />
      </div>
      <b className={`whitespace-nowrap text-right ${BAND_TEXT[b.k]}`}>{pct(p)}</b>
      <span><BandPill b={b} /></span>
    </div>
  );
}

/** Smaller, indented rows under a chapter: one per subchapter. */
export async function SubRows({ rows }: { rows: { k: string; n: number; p: number; b: Band }[] }) {
  if (!rows.length) return null;
  const t = await getT();
  return (
    <div className="border-b border-line pb-2 pl-5">
      {rows.map((r) => (
        <div key={r.k} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 py-1 text-sm sm:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_3.6em_3em]">
          <span className="leading-tight">↳ {r.k} <small className="text-mut">· {r.n} {t("Q")}</small></span>
          <div className="hidden h-1.5 rounded-full bg-line sm:block"><div className={`h-1.5 rounded-full ${BAND_BG[r.b.k]}`} style={{ width: `${Math.max(r.p, 1.5)}%` }} /></div>
          <b className={`text-right ${BAND_TEXT[r.b.k]}`}>{pct(r.p)}</b>
          <b className={`text-xs ${BAND_TEXT[r.b.k]}`}>{r.b.g}</b>
        </div>
      ))}
    </div>
  );
}

/** How many students fall into each band, as a stacked strip. */
export async function BandStrip({ bands }: { bands: Band[] }) {
  const t = await getT();
  const counts: Record<string, number> = {};
  for (const b of bands) counts[b.g] = (counts[b.g] ?? 0) + 1;
  return (
    <div className="flex h-7 gap-0.5 overflow-hidden rounded-md">
      {BANDS.map((b) =>
        counts[b.g] ? (
          <i key={b.g} title={`${b.g} ${t(b.en)}: ${counts[b.g]}`} className={`grid min-w-9 place-items-center text-xs font-bold not-italic text-white ${BAND_BG[b.k]}`} style={{ flex: counts[b.g] }}>{b.g} · {counts[b.g]}</i>
        ) : null,
      )}
    </div>
  );
}

export async function BandGuide() {
  const t = await getT();
  return (
    <section data-pdf-block>
      <h3 className="mb-2 mt-8 text-lg font-bold">{t("CDC letter grades")} {t("Q") === "Q" && <span className="text-sm font-normal text-mut">अक्षराङ्कन</span>}</h3>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {BANDS.map((b) => (
          <div key={b.g} className={`grid content-start gap-0.5 rounded-xl border-l-4 bg-card p-3 text-sm ${BAND_BORDER[b.k]}`}>
            <span className="flex items-baseline justify-between"><b className={`text-lg ${BAND_TEXT[b.k]}`}>{b.g} <small className="font-semibold">{t(b.en)}</small></b><small className="text-mut">GPA {b.gpa == null ? "–" : b.gpa.toFixed(1)}</small></span>
            <b>{t(b.range)} {t(b.en) !== b.np && <small className="font-normal text-mut">{b.np}</small>}</b>
            <span className="text-mut">{t(b.meaning)}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-mut">{t("Demands and question types: answered well = A+ to B, partially answered = C+ to D, missed = NG.")}</p>
    </section>
  );
}

export async function H3({ children, np }: { children: React.ReactNode; np?: string }) {
  // In Nepali the heading itself is already Nepali, so the small Nepali tag is dropped.
  if ((await getLang()) === "ne") np = undefined;
  return <h3 className="mb-2 mt-8 text-lg font-bold">{children} {np && <span className="text-sm font-normal text-mut">{np}</span>}</h3>;
}

/** The coloured score header used at the top of every report. */
export function ReportHead({ b, p, title, lines, score, sub, children, photo }: {
  b: Band;
  /** The student's profile photo, if they uploaded one. */
  photo?: string | null;
  /** The score in percent; shows the CDC letter grade and GPA. Leave out for an absent student. */
  p?: number;
  title: string;
  lines: React.ReactNode;
  score: string;
  sub: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`mt-4 grid gap-5 rounded-2xl border-l-8 bg-card p-5 sm:grid-cols-[1.4fr_1fr] ${BAND_BORDER[b.k]}`}>
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo && <img src={photo} alt="" className="h-20 w-20 shrink-0 rounded-full border-2 border-bg object-cover shadow-sm" />}
        <div className="min-w-0">
          <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
          <div className="mt-1 text-sm text-mut">{lines}</div>
        </div>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 sm:justify-end">
        <b className={`text-5xl font-extrabold leading-none sm:text-6xl ${BAND_TEXT[b.k]}`}>{score}</b>
        <span className="text-lg font-bold">{sub}</span>
        <BandPill b={b} />
        {p != null && <GradeBadge p={p} />}
      </div>
      {children && <div className="sm:col-span-2">{children}</div>}
    </div>
  );
}

/** The header of a printed report: who issued it and which exam it is for. */
export function LetterHead({ issuer, kind, np, exam, date, logo }: { issuer: string; kind: string; np: string; exam: string; date: string; /** The school's own logo; Ankada's mark when it has none. */ logo?: string | null }) {
  return (
    <section data-pdf-block className="flex items-start gap-4 border-b-2 border-pri pb-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo ?? "/logo-mark.png"} alt={logo ? issuer : "Ankada"} className={`shrink-0 object-contain ${logo ? "h-16 w-16" : "h-12 w-14"}`} />
      <div className="min-w-0 flex-1">
        <p className="text-xl font-extrabold leading-tight text-pri">{issuer}</p>
        <p className="text-sm font-semibold">{kind} {np !== kind && <span className="font-normal text-mut">{np}</span>}</p>
      </div>
      <div className="text-right text-xs text-mut">
        <p className="font-semibold text-ink">{exam}</p>
        <p>{date}</p>
      </div>
    </section>
  );
}

export async function PaperFooter({ generated }: { generated: string }) {
  const t = await getT();
  return (
    <section data-pdf-block className="mt-6 flex justify-between border-t border-line pt-2 text-[11px] text-mut">
      <span>Ankada · Marks Insights · {t("CDC Nepal aligned grades")}</span>
      <span>{t("Generated {date}", { date: generated })}</span>
    </section>
  );
}
