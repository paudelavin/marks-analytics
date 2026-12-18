"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { BLOOM, fmt, isQuestionComplete, type TagFlags } from "@/lib/exam-format";
import { saveQuestion, type QuestionDraft } from "../../actions";
import { SearchSelect } from "@/components/search-select";
import { useT } from "@/lib/i18n/client";

type Q = QuestionDraft & { id: string; label: string };
type Item = { id: string; name: string };

export function QuestionsEditor({ examId, questions, chapters, demands, types, start, disabled, flags }: {
  examId: string;
  questions: Q[];
  chapters: (Item & { subchapters: Item[] })[];
  demands: Item[];
  types: Item[];
  start: number;
  disabled: boolean;
  /** Which tags this subject uses; switched-off ones aren't shown. */
  flags: TagFlags;
}) {
  const t = useT();
  const { usesChapters, usesDemands, usesTypes } = flags;
  const complete = (q: Q) => isQuestionComplete({ ...q, fullMarks: q.fullMarks.trim() ? Number(q.fullMarks) : null, demands: q.demandIds }, flags);
  const router = useRouter();
  const [qs, setQs] = useState(questions);
  const [cur, setCur] = useState(start);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, startT] = useTransition();
  const dirty = useRef(new Set<number>());

  const q = qs[cur];
  const n = qs.length;
  const done = qs.filter(complete).length;
  const total = qs.reduce((a, x) => a + (Number(x.fullMarks) || 0), 0);
  const chapter = chapters.find((c) => c.id === q.chapterId);
  // The question list shows each question's chapter, or else its type, or else its Bloom level.
  const nameOf = (x: Q) =>
    usesChapters ? chapters.find((c) => c.id === x.chapterId)?.name
    : usesTypes ? types.find((y) => y.id === x.questionTypeId)?.name
    : t(BLOOM.find((b) => b.key === x.bloom)?.en ?? "") || undefined;

  const set = (patch: Partial<Q>) => {
    dirty.current.add(cur);
    setSaved(null);
    setQs((all) => all.map((x, i) => (i === cur ? { ...x, ...patch } : x)));
  };

  /** Saves the current question if it changed, then runs next(). */
  const saveThen = (next: () => void) =>
    startT(async () => {
      setError(null);
      if (dirty.current.has(cur) && !disabled) {
        const { id, label: _l, ...draft } = qs[cur];
        void _l;
        const r = await saveQuestion(examId, id, draft);
        if (!r.ok) { setError(t(r.error)); return; }
        dirty.current.delete(cur);
        setSaved(t("Question {q} saved.", { q: q.label }));
      }
      next();
    });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-pri p-3 text-white"><small className="block text-white/80">{t("Total full marks")}</small><b className="text-2xl">{fmt(total)}</b></div>
        <div className="card p-3"><small className="block text-mut">{t("Questions")}</small><b className="text-2xl">{n}</b></div>
        <div className="card p-3"><small className="block text-mut">{t("Set up")}</small><b className="text-2xl">{done} / {n}</b></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside className="card self-start p-2" aria-label={t("Questions")}>
          <div className="px-2 py-1 text-sm"><b>{t("{a} of {b}", { a: done, b: n })}</b> {t("complete")}
            <div className="mt-1 h-1.5 rounded-full bg-line"><div className="h-1.5 rounded-full bg-b4" style={{ width: `${(done / n) * 100}%` }} /></div>
          </div>
          <div className="mt-2 flex max-h-[60vh] gap-1 overflow-auto lg:flex-col">
            {qs.map((x, i) => (
              <button key={x.id} type="button" onClick={() => i !== cur && saveThen(() => setCur(i))} aria-current={i === cur}
                className={`flex min-w-40 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${i === cur ? "bg-bg shadow-sm ring-1 ring-pri" : "hover:bg-bg"}`}>
                <span className="grid h-7 min-w-7 place-items-center rounded-md bg-pri/10 px-1 font-bold text-pri">{x.label}</span>
                <span className="min-w-0 flex-1 truncate">{nameOf(x) ?? <span className="text-mut">{t("Not set")}</span>}
                  <small className="block text-mut">{x.fullMarks ? `${x.fullMarks} ${t("marks")}` : t("No mark yet")}</small>
                </span>
                {complete(x) && <span className="text-b4" aria-label={t("Complete")}>✓</span>}
              </button>
            ))}
          </div>
        </aside>
        <section className="card space-y-5 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid h-11 min-w-11 place-items-center rounded-lg bg-pri px-2 text-lg font-bold text-white">{q.label}</span>
            <div><h3 className="font-bold">{t("Question {q}", { q: q.label })}</h3><small className="text-mut">{t("{a} of {b}", { a: cur + 1, b: n })}</small></div>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${complete(q) ? "bg-b4/15 text-b4" : "bg-b0/15 text-b0"}`}>{complete(q) ? t("Complete") : t("Incomplete")}</span>
            {cur > 0 && !disabled && (
              <button type="button" className="btn-ghost ml-auto px-3 py-1.5" onClick={() => {
                const p = qs[cur - 1];
                set({ fullMarks: p.fullMarks, chapterId: p.chapterId, subchapterId: p.subchapterId, demandIds: p.demandIds, questionTypeId: p.questionTypeId, bloom: p.bloom });
              }}>{t("Copy from {q}", { q: qs[cur - 1].label })}</button>
            )}
          </div>

          <fieldset disabled={disabled} className="space-y-5">
            <div className="max-w-44">
              <label className="label" htmlFor="fm">{t("Full mark")} *</label>
              <input id="fm" className="input" type="number" min={0.5} max={100} step={0.5} inputMode="decimal" placeholder={t("e.g. 5")} value={q.fullMarks} onChange={(e) => set({ fullMarks: e.target.value })} />
            </div>
            {usesChapters && <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="ch">{t("Chapter")} *</label>
                <select id="ch" className="input" value={q.chapterId ?? ""} onChange={(e) => set({ chapterId: e.target.value || null, subchapterId: null })}>
                  <option value="">{t("Choose chapter")}</option>
                  {chapters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="sub">{t("Subchapter (optional)")}</label>
                <select id="sub" className="input" value={q.subchapterId ?? ""} disabled={!chapter} onChange={(e) => set({ subchapterId: e.target.value || null })}>
                  <option value="">{chapter ? t("Skip") : t("Choose a chapter first")}</option>
                  {chapter?.subchapters.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>}
            {usesDemands && <div>
              <p className="label">{t("Question demand")} * <span className="font-normal text-mut">{t("choose one or more")}</span></p>
              {demands.length ? (
                <SearchSelect multiple options={demands} value={q.demandIds} onChange={(ids) => set({ demandIds: ids })} placeholder={t("Choose demands")} noun={[t("demand"), t("demands")]} disabled={disabled} />
              ) : <p className="text-sm text-mut">{t("The superadmin hasn't added demands for this subject yet.")}</p>}
            </div>}
            {usesTypes && <div>
              <p className="label">{t("Question type")} *</p>
              {types.length > 20 ? (
                <SearchSelect options={types} value={q.questionTypeId ? [q.questionTypeId] : []} onChange={(ids) => set({ questionTypeId: ids[0] ?? null })} placeholder={t("Choose question type")} disabled={disabled} />
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {types.map((y) => (
                    <button key={y.id} type="button" aria-pressed={q.questionTypeId === y.id} onClick={() => set({ questionTypeId: y.id })}
                      className={`rounded-full border px-3 py-1 text-sm ${q.questionTypeId === y.id ? "border-pri bg-pri text-white" : "border-line bg-bg"}`}>{y.name}</button>
                  ))}
                  {!types.length && <p className="text-sm text-mut">{t("The superadmin hasn't added question types for this subject yet.")}</p>}
                </div>
              )}
            </div>}
            <div>
              <p className="label">{t("Bloom level")} *</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {BLOOM.map((b) => (
                  <button key={b.key} type="button" aria-pressed={q.bloom === b.key} onClick={() => set({ bloom: b.key })}
                    className={`rounded-lg border p-3 text-left ${q.bloom === b.key ? "border-pri bg-pri/5 ring-1 ring-pri" : "border-line bg-bg"}`}>
                    <b className="block">{t(b.en)}</b>{t(b.en) === b.en && <span className="text-sm">{b.np}</span>}<small className="block text-mut">{t(b.hint)}</small>
                  </button>
                ))}
              </div>
            </div>
          </fieldset>

          {error && <p role="alert" className="rounded-lg bg-acc/10 px-3 py-2 text-sm text-acc">{error}</p>}
          {saved && !error && <p className="text-sm text-b4">{saved}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <button type="button" className="btn-ghost" disabled={cur === 0 || pending} onClick={() => saveThen(() => setCur(cur - 1))}>{t("Previous question")}</button>
            {cur < n - 1 ? (
              <button type="button" className="btn-primary" disabled={pending} onClick={() => saveThen(() => setCur(cur + 1))}>{pending ? t("Saving…") : t("Next question: {q}", { q: qs[cur + 1].label })}</button>
            ) : (
              <button type="button" className="btn-primary" disabled={pending} onClick={() => saveThen(() => router.push(`/teacher/exams/${examId}/preview`))}>
                {pending ? t("Saving…") : done === n ? t("Continue to preview") : t("Save and preview ({n} incomplete)", { n: n - done })}
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
