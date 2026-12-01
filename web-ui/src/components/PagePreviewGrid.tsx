import { useEffect, useRef, useState } from "react";
import { Palette, Prohibit, SelectionBackground } from "@phosphor-icons/react";
import type { ParsedPdfDocument } from "../lib/pdfParser";
import { renderPdfPageToCanvas } from "../lib/pdfParser";

interface PagePreviewGridProps {
  doc: ParsedPdfDocument;
  selectedPages: Set<number>;
  colorPages: Set<number>;
  supportsColor: boolean;
  onTogglePageColor: (pageNum: number) => void;
}

function SyntheticA4Preview({ pageNum, isColor }: { pageNum: number; isColor: boolean }) {
  const accent = isColor ? "#0284c7" : "#475569";
  const bar2 = isColor ? "#109671" : "#94a3b8";
  const bar3 = isColor ? "#d98a16" : "#cbd5e1";

  return (
    <div
      className="flex h-full w-full flex-col justify-between bg-white p-3 text-left select-none"
      style={{ filter: isColor ? "none" : "grayscale(100%)" }}
    >
      <div className="space-y-1.5">
        <div className="h-2 w-2/3 rounded-full" style={{ backgroundColor: accent }} />
        <div className="h-1.5 w-1/2 rounded-full bg-slate-200" />
      </div>
      {pageNum === 6 ? (
        <div className="my-2 flex flex-1 items-end gap-1.5 rounded-md bg-slate-50 p-2">
          <div className="w-1/4 rounded-t" style={{ height: "45%", backgroundColor: accent }} />
          <div className="w-1/4 rounded-t" style={{ height: "78%", backgroundColor: bar2 }} />
          <div className="w-1/4 rounded-t" style={{ height: "62%", backgroundColor: bar3 }} />
          <div className="w-1/4 rounded-t" style={{ height: "92%", backgroundColor: accent }} />
        </div>
      ) : (
        <div className="my-2 flex-1 space-y-1.5 pt-1">
          <div className="h-1.5 w-full rounded bg-slate-200" />
          <div className="h-1.5 w-11/12 rounded bg-slate-200" />
          <div className="h-1.5 w-4/5 rounded bg-slate-200" />
          <div className="h-1.5 w-full rounded bg-slate-100" />
          <div className="h-1.5 w-5/6 rounded bg-slate-100" />
          <div className="h-1.5 w-3/4 rounded bg-slate-100" />
        </div>
      )}
      <div className="flex items-center justify-between text-[9px] text-slate-400">
        <span>A4 • Sheet</span>
        <span className="font-mono-tabular">p.{pageNum}</span>
      </div>
    </div>
  );
}

function PageThumbCard({
  doc,
  pageNum,
  included,
  isColor,
  supportsColor,
  onToggle,
}: {
  doc: ParsedPdfDocument;
  pageNum: number;
  included: boolean;
  isColor: boolean;
  supportsColor: boolean;
  onToggle: () => void;
}) {
  const containerRef = useRef<HTMLButtonElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    if (!doc.proxy || rendered) return;
    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && canvasRef.current && doc.proxy) {
          setRendered(true);
          void renderPdfPageToCanvas(doc.proxy, pageNum, canvasRef.current, 210);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [doc.proxy, pageNum, rendered]);

  return (
    <button
      ref={containerRef}
      type="button"
      disabled={!included || !supportsColor}
      onClick={onToggle}
      className="tactile-press group flex flex-col rounded-[14px] border p-2.5 text-left disabled:cursor-default"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: !included
          ? "var(--border-crisp)"
          : isColor
            ? "var(--action-primary)"
            : "var(--border-subtle)",
        opacity: included ? 1 : 0.48,
        boxShadow: included ? "var(--shadow-card)" : "none",
      }}
    >
      <div
        className="relative aspect-[210/297] w-full overflow-hidden rounded-[8px] border"
        style={{ borderColor: "var(--border-crisp)", backgroundColor: "#ffffff" }}
      >
        {doc.proxy ? (
          <canvas
            ref={canvasRef}
            className="h-full w-full object-contain"
            style={{ filter: isColor ? "none" : "grayscale(100%)" }}
          />
        ) : (
          <SyntheticA4Preview pageNum={pageNum} isColor={isColor} />
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-1">
        <span className="font-mono-tabular text-xs font-bold" style={{ color: "var(--text-primary)" }}>
          P.{pageNum}
        </span>
        {!included ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
          >
            <Prohibit size={11} />
            Skipped
          </span>
        ) : isColor ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
            style={{ backgroundColor: "var(--action-primary)" }}
          >
            <Palette size={11} weight="bold" />
            Color
          </span>
        ) : (
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: "var(--bg-well)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <SelectionBackground size={11} />
            B&amp;W
          </span>
        )}
      </div>
    </button>
  );
}

export function PagePreviewGrid({
  doc,
  selectedPages,
  colorPages,
  supportsColor,
  onTogglePageColor,
}: PagePreviewGridProps) {
  const pages = Array.from({ length: doc.totalPages }, (_, idx) => idx + 1);

  return (
    <div className="surface-well p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
          A4 Paper Desk Preview •{" "}
          <span className="font-mono-tabular" style={{ color: "var(--text-primary)" }}>
            {doc.totalPages} pages
          </span>
        </div>
        <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
          {supportsColor
            ? "Tap any included page to toggle B&W / Color"
            : "Color disabled by Operator (B&W only)"}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {pages.map((pageNum) => (
          <PageThumbCard
            key={pageNum}
            doc={doc}
            pageNum={pageNum}
            included={selectedPages.has(pageNum)}
            isColor={colorPages.has(pageNum)}
            supportsColor={supportsColor}
            onToggle={() => onTogglePageColor(pageNum)}
          />
        ))}
      </div>
    </div>
  );
}
