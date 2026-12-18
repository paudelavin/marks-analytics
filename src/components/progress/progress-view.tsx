import Link from "next/link";
import { Fragment } from "react";
import { formatDate } from "@/lib/licences";
import { BAND_SOFT, BAND_TEXT, band, pct } from "@/lib/report-math";
import type { OF, PRow, ProgressData } from "@/lib/progress";
import { BandPill } from "@/components/report/parts";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/shared";

const BAND_FILL = ["fill-b0", "fill-b1", "fill-b2", "fill-b3", "fill-b4"] as const;
const p = (x: OF | null | undefined) => (x && x.f > 0 ? (x.o * 100) / x.f : null);

/** First and latest available score in a row, and the change between them. */
function change(cells: (OF | null)[]) {
  const vals = cells.map(p).filter((v): v is number => v != null);
  if (vals.length < 2) return null;
  return vals.at(-1)! - vals[0];
}

export async function Delta({ d }: { d: number | null }) {
  const t = await getT();
  if (d == null) return <span className="text-mut">–</span>;
  const r = Math.round(d);
  const tone = r > 0 ? "text-b4" : r < 0 ? "text-b1" : "text-mut";
  return <b className={`whitespace-nowrap ${tone}`} title={t("Change from the first to the latest exam")}>{r > 0 ? "▲" : r < 0 ? "▼" : "■"} {r > 0 ? "+" : ""}{r} {t("pts")}</b>;
}

function Cell({ v }: { v: OF | null }) {
  const x = p(v);
  if (x == null) return <td className="px-2 py-1.5 text-center text-mut">–</td>;
  const b = band(x);
  return (
    <td className="px-1 py-1 text-center">
      <span className={`inline-block min-w-14 rounded-md px-1.5 py-0.5 text-xs font-bold ${BAND_SOFT[b.k]} ${BAND_TEXT[b.k]}`}>{pct(x)} <small>{b.g}</small></span>
    </td>
  );
}

/** A simple line chart of the score in each exam, with a dot coloured by grade. */
function TrendChart({ data, t }: { data: ProgressData; t: T }) {
  const pts = data.overall.map(p);
  const W = 960, H = 260, L = 40, R = 16, T = 22, B = 46, PAD = 70;
  const n = data.exams.length;
  const x = (i: number) => (n === 1 ? (L + W - R) / 2 : L + PAD + (i * (W - L - R - 2 * PAD)) / (n - 1));
  const y = (v: number) => T + ((100 - v) * (H - T - B)) / 100;
  const line = pts.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).filter(Boolean).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[600px]" role="img" aria-label={t("Score in each exam, oldest to newest")}>
      {[0, 35, 60, 80, 100].map((g) => (
        <g key={g}>
          <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} className="stroke-line" strokeDasharray={g === 35 ? "4 3" : undefined} />
          <text x={L - 6} y={y(g) + 3} textAnchor="end" className="fill-mut text-[10px]">{g}%</text>
        </g>
      ))}
      <text x={W - R} y={y(35) - 4} textAnchor="end" className="fill-mut text-[9px]">{t("35% pass mark")}</text>
      {line && <polyline points={line} fill="none" className="stroke-pri" strokeWidth={2.5} strokeLinejoin="round" />}
      {pts.map((v, i) => {
        if (v == null) return null;
        const b = band(v);
        return (
          <g key={i}>
            <circle cx={x(i)} cy={y(v)} r={6} className={`${BAND_FILL[b.k]} stroke-white`} strokeWidth={2} />
            <text x={x(i)} y={y(v) - 11} textAnchor="middle" className="fill-ink text-[11px] font-bold">{Math.round(v)}% {b.g}</text>
          </g>
        );
      })}
      {data.exams.map((e, i) => (
        <text key={e.id} x={x(i)} y={H - B + 18} textAnchor="middle" className="fill-mut text-[10px]">
          {e.title.length > 18 ? `${e.title.slice(0, 17)}…` : e.title}
          <tspan x={x(i)} dy={13}>{formatDate(e.date)}</tspan>
        </text>
      ))}
    </svg>
  );
}

function RowTable({ title, rows, exams, subs, t }: { title: string; rows: PRow[]; exams: ProgressData["exams"]; subs?: PRow[]; t: T }) {
  if (!rows.length) return null;
  return (
    <section className="card overflow-x-auto bg-bg p-4">
      <h2 className="mb-2 font-bold">{title}</h2>
      <table className="w-full min-w-[560px] text-sm">
        <thead className="text-left text-xs text-mut">
          <tr>
            <th className="py-1.5 pr-2"> </th>
            {exams.map((e) => <th key={e.id} className="px-1 text-center font-semibold" title={e.title}>{e.title.length > 14 ? `${e.title.slice(0, 13)}…` : e.title}<small className="block font-normal">{formatDate(e.date)}</small></th>)}
            <th className="pl-2 text-right">{t("Change")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const kids = subs?.filter((s) => s.parent === r.id) ?? [];
            return (
              <Fragment key={r.id}>
                <tr className="border-t border-line">
                  <td className="py-1.5 pr-2 font-semibold">{t(r.label)}</td>
                  {r.cells.map((c, i) => <Cell key={i} v={c} />)}
                  <td className="pl-2 text-right"><Delta d={change(r.cells)} /></td>
                </tr>
                {kids.map((k) => (
                  <tr key={k.id} className="text-xs">
                    <td className="py-1 pl-4 pr-2 text-mut">↳ {k.label}</td>
                    {k.cells.map((c, i) => <Cell key={i} v={c} />)}
                    <td className="pl-2 text-right"><Delta d={change(k.cells)} /></td>
                  </tr>
                ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/** Progress over time for one student or a group (section, grade). */
export async function ProgressView({ data, who, studentHref }: { data: ProgressData; who: string; studentHref?: (id: string) => string }) {
  const t = await getT();
  if (!data.exams.length) return <p className="card bg-bg p-6 text-center text-sm text-mut">{t("No exams with marks match these filters yet.")}</p>;
  const scores = data.overall.map(p);
  const avail = scores.filter((v): v is number => v != null);
  const first = avail[0], last = avail.at(-1);
  const best = avail.length ? Math.max(...avail) : null;
  const group = data.students.length > 1 || !!studentHref;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card bg-bg p-4"><div className="text-sm text-mut">{t("Exams compared")}</div><div className="mt-1 text-2xl font-bold">{data.exams.length}</div></div>
        <div className="card bg-bg p-4"><div className="text-sm text-mut">{t("First exam")}</div><div className="mt-1 text-2xl font-bold">{first == null ? "–" : <span className={BAND_TEXT[band(first).k]}>{pct(first)} <small>{band(first).g}</small></span>}</div></div>
        <div className="card bg-bg p-4"><div className="text-sm text-mut">{t("Latest exam")}</div><div className="mt-1 text-2xl font-bold">{last == null ? "–" : <span className={BAND_TEXT[band(last).k]}>{pct(last)} <small>{band(last).g}</small></span>}</div></div>
        <div className="card bg-bg p-4"><div className="text-sm text-mut">{t("Change")}</div><div className="mt-1 text-2xl"><Delta d={change(data.overall)} /></div>{best != null && <div className="mt-0.5 text-xs text-mut">{t("Best")}: {pct(best)}</div>}</div>
      </div>

      <section className="card bg-bg p-4">
        <h2 className="font-bold">{t("{who}: score in each exam", { who })}</h2>
        <div className="overflow-x-auto"><TrendChart data={data} t={t} /></div>
      </section>

      <section className="card overflow-x-auto bg-bg p-4">
        <h2 className="mb-2 font-bold">{t("Exam by exam")}</h2>
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-mut"><tr><th className="py-1.5">{t("Exam")}</th><th>{t("Date")}</th><th>{t("Teacher")}</th>{group && <th className="text-right">{t("Students")}</th>}<th className="text-right">{t("Score")}</th><th className="pl-3">{t("Letter grade")}</th><th className="text-right">{t("vs previous")}</th></tr></thead>
          <tbody>
            {data.exams.map((e, i) => {
              const v = scores[i];
              const prev = scores.slice(0, i).filter((x): x is number => x != null).at(-1);
              return (
                <tr key={e.id} className="border-t border-line">
                  <td className="py-1.5 font-semibold">{e.title}</td>
                  <td>{formatDate(e.date)}</td>
                  <td>{e.teacher}</td>
                  {group && <td className="text-right">{data.present[i]}</td>}
                  <td className="text-right">{v == null ? <span className="text-mut">{t("Absent")}</span> : pct(v)}</td>
                  <td className="pl-3">{v != null && <BandPill b={band(v)} short />}</td>
                  <td className="text-right">{v != null && prev != null ? <Delta d={v - prev} /> : <span className="text-mut">–</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <RowTable title={t("Thinking level (Bloom) over time")} rows={data.bloom} exams={data.exams} t={t} />
      {data.usesChapters && <RowTable title={t("Chapters and subchapters over time")} rows={data.chapters} subs={data.subchapters} exams={data.exams} t={t} />}

      {group && studentHref && data.students.length > 0 && (
        <section className="card overflow-x-auto bg-bg p-4">
          <h2 className="mb-2 font-bold">{t("Each student")}</h2>
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-xs text-mut">
              <tr>
                <th className="py-1.5 pr-2">{t("Student")}</th>
                {data.exams.map((e) => <th key={e.id} className="px-1 text-center font-semibold" title={e.title}>{e.title.length > 14 ? `${e.title.slice(0, 13)}…` : e.title}</th>)}
                <th className="pl-2 text-right">{t("Change")}</th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((s) => (
                <tr key={s.id} className="border-t border-line">
                  <td className="py-1.5 pr-2"><Link href={studentHref(s.id)} className="font-semibold text-pri hover:underline">{s.name}</Link> <small className="text-mut">{s.section} · {s.rollNo}</small></td>
                  {s.cells.map((c, i) => <Cell key={i} v={c} />)}
                  <td className="pl-2 text-right"><Delta d={change(s.cells)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-mut">{t("“–” means the student didn't sit that exam (absent or not assigned).")}</p>
        </section>
      )}
      <p className="text-xs text-mut">{t("Exams are in date order. Each % uses the same rules as the reports: marks obtained ÷ full marks; N/A counts as 0; absent students are left out of that exam. Change = latest minus first, in percentage points.")}</p>
    </div>
  );
}
