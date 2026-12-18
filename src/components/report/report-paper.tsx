"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { recordPdf } from "@/lib/activity-actions";

/**
 * A report with a "Download PDF" button. The web view is unchanged; the PDF uses an A4 sheet.
 * The PDF is made in the browser: each block marked data-pdf-block is drawn as an
 * image and placed on A4 pages in order, starting a new page when a block won't fit
 * (a block taller than a page is split across pages).
 */
export function ReportPaper({ fileName, head, foot, children }: { fileName: string; head: React.ReactNode; foot: React.ReactNode; children: React.ReactNode }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    if (!ref.current) return;
    setBusy(true);
    setError(null);
    try {
      await buildPdf([ref.current], fileName);
      void recordPdf(fileName, 1, true).catch(() => {});
    } catch (e) {
      void recordPdf(fileName, 1, false, e instanceof Error ? e.message : String(e)).catch(() => {});
      setError(t("The PDF couldn't be made in this browser. Please try again, or use a recent Chrome, Edge or Firefox."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4">
      <div className="mb-2 flex flex-wrap items-center justify-end gap-2">
        {error && <p role="alert" className="mr-auto text-sm text-acc">{error}</p>}
        <button type="button" className="btn-primary" onClick={download} disabled={busy}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
          {busy ? t("Making PDF…") : t("Download PDF (A4)")}
        </button>
      </div>
      {/* On screen: the normal web layout. */}
      {children}
      {/* For the PDF only: the same report on an A4 sheet with letterhead and footer, kept off screen. */}
      <div aria-hidden="true" inert className="pointer-events-none fixed top-0 -left-[10000px]">
        <div ref={ref} className="report-paper w-[210mm] space-y-1 bg-white px-[12mm] py-[10mm] text-[13px]">
          {head}
          {children}
          {foot}
        </div>
      </div>
    </div>
  );
}

/**
 * Draws each sheet's [data-pdf-block] elements onto A4 pages. Every sheet starts on a new page,
 * so many students' reports can go into one PDF.
 */
export async function buildPdf(sheets: HTMLElement[], fileName: string, onProgress?: (done: number) => void) {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const W = 210, H = 297, M = 12; // page size and margin, mm
  const usableW = W - 2 * M, usableH = H - 2 * M;
  const gap = 4;
  let y = M;
  for (const [n, sheet] of sheets.entries()) {
    if (n > 0) { pdf.addPage(); y = M; }
    for (const el of Array.from(sheet.querySelectorAll<HTMLElement>("[data-pdf-block]"))) {
      const canvas = await toCanvas(el, { pixelRatio: 2, backgroundColor: "#ffffff", cacheBust: true });
      const mmPerPx = usableW / canvas.width;
      const blockH = canvas.height * mmPerPx;
      if (blockH <= usableH) {
        if (y + blockH > H - M) { pdf.addPage(); y = M; }
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", M, y, usableW, blockH);
        y += blockH + gap;
      } else {
        // Taller than a page: slice it.
        if (y > M) { pdf.addPage(); y = M; }
        const slicePx = Math.floor(usableH / mmPerPx);
        for (let top = 0; top < canvas.height; top += slicePx) {
          const h = Math.min(slicePx, canvas.height - top);
          const part = document.createElement("canvas");
          part.width = canvas.width; part.height = h;
          part.getContext("2d")!.drawImage(canvas, 0, top, canvas.width, h, 0, 0, canvas.width, h);
          if (top > 0) { pdf.addPage(); y = M; }
          pdf.addImage(part.toDataURL("image/jpeg", 0.92), "JPEG", M, y, usableW, h * mmPerPx);
          y += h * mmPerPx + gap;
        }
      }
    }
    onProgress?.(n + 1);
  }
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setFontSize(8);
    pdf.setTextColor(120);
    pdf.text(`${i} / ${pages}`, W - M, H - 5, { align: "right" });
  }
  pdf.save(`${fileName.replace(/[\\/:*?"<>|]+/g, "").trim() || "report"}.pdf`);
}

/**
 * "Download all reports": every student's report card in one PDF, each starting on a new page.
 * The sheets are only put on the page (off screen) while the PDF is being made.
 */
export function BulkReportPdf({ fileName, count, sheets }: { fileName: string; count: number; sheets: React.ReactNode[] }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!busy) return;
    let cancelled = false;
    (async () => {
      await new Promise((r) => setTimeout(r, 50)); // let the sheets render
      try {
        const els = Array.from(ref.current?.querySelectorAll<HTMLElement>("[data-pdf-sheet]") ?? []);
        await buildPdf(els, fileName, (n) => !cancelled && setDone(n));
        void recordPdf(fileName, els.length, true).catch(() => {});
      } catch (e) {
        void recordPdf(fileName, count, false, e instanceof Error ? e.message : String(e)).catch(() => {});
        setError(t("The PDF couldn't be made in this browser. Please try again, or use a recent Chrome, Edge or Firefox."));
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => { cancelled = true; };
  }, [busy, fileName, t, count]);

  return (
    <>
      {error && <p role="alert" className="text-sm text-acc">{error}</p>}
      <button type="button" className="btn-ghost" disabled={busy || !count} onClick={() => { setDone(0); setError(null); setBusy(true); }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
        {busy ? `${t("Making PDF…")} ${t("{a} of {b}", { a: done, b: count })}` : t("Download all reports ({n}) as one PDF", { n: count })}
      </button>
      {busy && (
        <div aria-hidden="true" inert className="pointer-events-none fixed top-0 -left-[10000px]">
          <div ref={ref}>
            {sheets.map((sheet, i) => (
              <div key={i} data-pdf-sheet className="report-paper w-[210mm] space-y-1 bg-white px-[12mm] py-[10mm] text-[13px]">{sheet}</div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
