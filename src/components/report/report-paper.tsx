"use client";

import { useRef, useState } from "react";

/**
 * A report laid out as an A4 sheet, with a "Download PDF" button.
 * The PDF is made in the browser: each block marked data-pdf-block is drawn as an
 * image and placed on A4 pages in order, starting a new page when a block won't fit
 * (a block taller than a page is split across pages).
 */
export function ReportPaper({ fileName, children }: { fileName: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    if (!ref.current) return;
    setBusy(true);
    setError(null);
    try {
      const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
      const W = 210, H = 297, M = 12; // page size and margin, mm
      const usableW = W - 2 * M, usableH = H - 2 * M;
      let y = M;
      const blocks = Array.from(ref.current.querySelectorAll<HTMLElement>("[data-pdf-block]"));
      for (const el of blocks) {
        const canvas = await toCanvas(el, { pixelRatio: 2, backgroundColor: "#ffffff", cacheBust: true });
        const mmPerPx = usableW / canvas.width;
        const blockH = canvas.height * mmPerPx;
        const gap = 4;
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
      const pages = pdf.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        pdf.setPage(i);
        pdf.setFontSize(8);
        pdf.setTextColor(120);
        pdf.text(`Page ${i} of ${pages}`, W - M, H - 5, { align: "right" });
      }
      pdf.save(`${fileName.replace(/[\\/:*?"<>|]+/g, "").trim() || "report"}.pdf`);
    } catch {
      setError("The PDF couldn't be made in this browser. Please try again, or use a recent Chrome, Edge or Firefox.");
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
          {busy ? "Making PDF…" : "Download PDF (A4)"}
        </button>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-card p-3 sm:p-6">
        <div ref={ref} className="report-paper mx-auto w-full max-w-[210mm] space-y-1 bg-white px-[8mm] py-[10mm] text-[13px] shadow-lg ring-1 ring-black/5 sm:px-[12mm]">
          {children}
        </div>
      </div>
    </div>
  );
}
