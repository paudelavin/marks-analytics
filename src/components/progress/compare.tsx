import { Fragment } from "react";
import type { ReportData } from "@/lib/report";
import { BLOOM } from "@/lib/exam-format";
import { agg, band, BAND_SOFT, BAND_TEXT, groupBy, level, LEVEL_GRADES, pct, type Level, type RQuestion } from "@/lib/report-math";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/shared";
import { BandPill } from "@/components/report/parts";
import { Delta } from "./progress-view";

/** One side of a comparison: an exam's report data and the students it covers (absent students already left out). */
export type Side = { data: ReportData; ids: string[]; label: string };

type Row = { k: string; p: number };
const rows = (s: Side, by: (q: RQuestion) => string | string[], order: string[]): Row[] =>
  groupBy(s.data.questions, by, order).map(([k, qs]) => ({ k, p: agg(s.data.marks, s.ids, qs).p }));

function Score({ p }: { p: number | undefined }) {
  if (p == null) return <span className="text-mut">–</span>;
  const b = band(p);
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${BAND_SOFT[b.k]} ${BAND_TEXT[b.k]}`}>{pct(p)} · {b.g}</span>;
}

function H({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <>
      <h3 className="mb-2 mt-7 text-xs font-bold uppercase tracking-wide text-mut">{children}</h3>
      {note && <p className="-mt-1 mb-2 text-xs italic text-mut">{note}</p>}
    </>
  );
}

/** Shared items side by side with the change, then the items only one side has. */
async function Overlap({ title, noun, A, B, la, lb, subs, t }: {
  title: string; noun: string; A: Row[]; B: Row[]; la: string; lb: string; t: T;
  /** Subchapter rows under each shared chapter: [parent, rowsA, rowsB]. */
  subs?: Map<string, [Row[], Row[]]>;
}) {
  const inB = new Map(B.map((r) => [r.k, r.p]));
  const inA = new Map(A.map((r) => [r.k, r.p]));
  const shared = A.filter((r) => inB.has(r.k));
  const onlyA = A.filter((r) => !inB.has(r.k)), onlyB = B.filter((r) => !inA.has(r.k));
  const note = shared.length
    ? onlyA.length + onlyB.length
      ? t("Shared {noun} are compared directly; {n} asked in only one exam are listed separately.", { noun: t(noun), n: onlyA.length + onlyB.length })
      : t("Shared {noun} are compared directly.", { noun: t(noun) })
    : t("No shared {noun} between these two.", { noun: t(noun) });
  const list = (rs: Row[]) => rs.length
    ? <table className="w-full text-sm"><tbody>{rs.map((r) => <tr key={r.k} className="border-t border-line first:border-0"><td className="py-1.5 pr-2">{r.k}</td><td className="py-1.5 text-right"><Score p={r.p} /></td></tr>)}</tbody></table>
    : <p className="text-xs text-mut">{t("None")}</p>;
  return (
    <section>
      <H note={note}>{title}</H>
      {shared.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-card text-left text-xs text-mut">
              <tr><th className="p-2.5"> </th><th className="p-2.5 text-center">{la}</th><th className="p-2.5 text-center">{lb}</th><th className="p-2.5 text-right">{t("Change")}</th></tr>
            </thead>
            <tbody>
              {shared.map((r) => {
                const b = inB.get(r.k)!;
                const [sa, sb] = subs?.get(r.k) ?? [[], []];
                const sbm = new Map(sb.map((x) => [x.k, x.p]));
                const kids = sa.filter((x) => sbm.has(x.k));
                return (
                  <Fragment key={r.k}>
                    <tr className="border-t border-line">
                      <td className="p-2.5 font-semibold">{r.k}</td>
                      <td className="p-2.5 text-center"><Score p={r.p} /></td>
                      <td className="p-2.5 text-center"><Score p={b} /></td>
                      <td className="p-2.5 text-right"><Delta d={b - r.p} /></td>
                    </tr>
                    {kids.map((x) => (
                      <tr key={x.k} className="text-xs">
                        <td className="py-1 pl-6 pr-2 text-mut">↳ {x.k}</td>
                        <td className="py-1 text-center"><Score p={x.p} /></td>
                        <td className="py-1 text-center"><Score p={sbm.get(x.k)} /></td>
                        <td className="py-1 pr-2.5 text-right"><Delta d={sbm.get(x.k)! - x.p} /></td>
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {(onlyA.length > 0 || onlyB.length > 0) && (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div><p className="mb-1 text-xs font-semibold text-mut">{t("Only in {x}", { x: la })}</p>{list(onlyA)}</div>
          <div><p className="mb-1 text-xs font-semibold text-mut">{t("Only in {x}", { x: lb })}</p>{list(onlyB)}</div>
        </div>
      )}
    </section>
  );
}

const LEVELS: [Level, string, number][] = [["well", "Answered well", 4], ["partial", "Partially answered", 2], ["missed", "Missed most", 1]];

/**
 * Two exams (or two sections, or one student in two exams) side by side, in the same layout:
 * overall score, Bloom levels, chapters with subchapters, question types and question demands.
 * Every % uses the report rules (marks obtained ÷ full marks; N/A counts 0; absent left out).
 */
export async function CompareResult({ A, B, student }: { A: Side; B: Side; student?: boolean }) {
  const t = await getT();
  const la = A.label, lb = B.label;
  const oa = agg(A.data.marks, A.ids, A.data.questions), ob = agg(B.data.marks, B.ids, B.data.questions);
  const ex = A.data.exam;
  const bloomA = new Map(rows(A, (q) => q.bloom, []).map((r) => [r.k, r.p]));
  const bloomB = new Map(rows(B, (q) => q.bloom, []).map((r) => [r.k, r.p]));
  const chapters = ex.usesChapters && B.data.exam.usesChapters;
  const subsOf = (s: Side) => new Map(groupBy(s.data.questions, (q) => q.chapter, s.data.order.chapters).map(([k, qs]) => [k, groupBy(qs.filter((q) => q.subchapter), (q) => q.subchapter!, []).map(([sk, sq]) => ({ k: sk, p: agg(s.data.marks, s.ids, sq).p }))]));
  const subA = chapters ? subsOf(A) : new Map(), subB = chapters ? subsOf(B) : new Map();
  const subs = new Map<string, [Row[], Row[]]>([...subA.keys()].map((k) => [k, [subA.get(k) ?? [], subB.get(k) ?? []]]));
  const demA = ex.usesDemands ? rows(A, (q) => q.demands, A.data.order.demands) : [];
  const demB = B.data.exam.usesDemands ? rows(B, (q) => q.demands, B.data.order.demands) : [];

  const card = (l: string, a: typeof oa, n: number) => (
    <div className="rounded-xl bg-card p-4">
      <p className="text-xs text-mut">{l}</p>
      <p className={`mt-1 text-3xl font-extrabold ${BAND_TEXT[a.band.k]}`}>{pct(a.p)}</p>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-mut"><BandPill b={a.band} /><span>{student ? `${Math.round(a.o * 10) / 10} / ${Math.round(a.f * 10) / 10} ${t("marks")}` : n === 1 ? t("1 student") : t("{n} students", { n })}</span></div>
    </div>
  );

  return (
    <div>
      <H>{student ? t("Overall score") : t("Class achievement")}</H>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
        {card(la, oa, A.ids.length)}
        {card(lb, ob, B.ids.length)}
        <div className="text-center text-sm"><p className="text-xs text-mut">{t("Change")}</p><div className="text-xl"><Delta d={ob.p - oa.p} /></div></div>
      </div>

      <H>{t("Thinking level (Bloom)")}</H>
      <div className="mb-1 flex flex-wrap gap-4 text-xs text-mut">
        <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-pri align-middle" />{la}</span>
        <span><i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-acc align-middle" />{lb}</span>
      </div>
      {BLOOM.filter((b) => bloomA.has(b.key) || bloomB.has(b.key)).map((b) => {
        const a = bloomA.get(b.key), c = bloomB.get(b.key);
        return (
          <div key={b.key} className="grid grid-cols-1 items-center gap-x-4 gap-y-1 border-b border-line py-2 sm:grid-cols-[10rem_minmax(0,1fr)_13rem]">
            <b className="text-sm">{t(b.en)}</b>
            <div className="space-y-1">
              <div className="h-2 rounded-full bg-line"><div className="h-2 rounded-full bg-pri" style={{ width: a == null ? 0 : `${Math.max(a, 1)}%` }} /></div>
              <div className="h-2 rounded-full bg-line"><div className="h-2 rounded-full bg-acc" style={{ width: c == null ? 0 : `${Math.max(c, 1)}%` }} /></div>
            </div>
            <div className="flex items-center justify-end gap-2 text-sm">
              <span>{a == null ? "–" : pct(a)} → {c == null ? "–" : pct(c)}</span>
              {a != null && c != null && <Delta d={c - a} />}
            </div>
          </div>
        );
      })}
      <p className="mt-1 text-xs text-mut">{t("“–” means the exam had no question at that level.")}</p>

      {chapters && (
        <Overlap t={t} title={t("Chapters and subchapters")} noun="chapters" la={la} lb={lb} subs={subs}
          A={rows(A, (q) => q.chapter, A.data.order.chapters)} B={rows(B, (q) => q.chapter, B.data.order.chapters)} />
      )}
      {ex.usesTypes && B.data.exam.usesTypes && (
        <Overlap t={t} title={t("Question type")} noun="question types" la={la} lb={lb}
          A={rows(A, (q) => q.type, A.data.order.types)} B={rows(B, (q) => q.type, B.data.order.types)} />
      )}
      {demA.length + demB.length > 0 && (
        <section>
          <H note={t("A demand appears under an exam only if that exam asked it.")}>{t("Question demand")}</H>
          <div className="space-y-4">
            {LEVELS.map(([lv, title, k]) => {
              const col = (rs: Row[], l: string) => {
                const ns = rs.filter((r) => level(r.p) === lv);
                return (
                  <div>
                    <p className="mb-1 border-b border-line pb-1 text-xs font-semibold text-mut">{l}</p>
                    {ns.length ? <ul className="list-disc space-y-0.5 pl-5 text-sm">{ns.map((r) => <li key={r.k}>{r.k} <small className="text-mut">{pct(r.p)}</small></li>)}</ul> : <p className="text-xs text-mut">{t("None")}</p>}
                  </div>
                );
              };
              return (
                <div key={lv}>
                  <span className={`mb-2 inline-block rounded-lg px-3 py-1 text-sm font-semibold ${BAND_SOFT[k]} ${BAND_TEXT[k]}`}>{t(title)} <small className="font-normal">({t(LEVEL_GRADES[lv])})</small></span>
                  <div className="grid gap-4 sm:grid-cols-2">{col(demA, la)}{col(demB, lb)}</div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
