import { useEffect, useRef, useState } from "react";
import { Prohibit } from "@phosphor-icons/react";
import type { ParsedPdfDocument } from "../lib/pdfParser";
import { renderPdfPageToCanvas } from "../lib/pdfParser";
import { formatPhp } from "../lib/pageRange";

interface PagePreviewGridProps {
  doc: ParsedPdfDocument;
  selectedPages: Set<number>;
  colorPages: Set<number>;
  supportsColor: boolean;
  bwRate: number;
  colorRate: number;
  onTogglePageColor: (pageNum: number) => void;
}

const SAMPLE_TITLES: Record<number, string> = {
  1: "PAGE 1 • COVER & TITLE",
  2: "PAGE 2 • ABSTRACT",
  3: "PAGE 3 • INTRODUCTION",
  4: "PAGE 4 • METHODOLOGY",
  5: "PAGE 5 • HARDWARE BLOCK",
  6: "PAGE 6 • COLOR FIGURE",
};

function SyntheticA4Preview({ pageNum, isColor }: { pageNum: number; isColor: boolean }) {
  const title = SAMPLE_TITLES[pageNum] || `PAGE ${pageNum}`;

  return (
    <div
      className="flex h-full w-full flex-col justify-between p-2.5 text-left select-none sm:p-3.5"
      style={{
        backgroundColor: isColor ? "var(--bg-surface)" : "var(--palette-slate-50)",
        filter: isColor ? "none" : "grayscale(100%)",
      }}
    >
      <div>
        <div
          className="truncate text-[9px] font-bold tracking-wide uppercase sm:text-[11px]"
          style={{ color: isColor ? "var(--action-primary)" : "var(--text-primary)" }}
        >
          {title}
        </div>

        {pageNum === 6 ? (
          <div className="mt-2.5 space-y-2">
            <div
              className="h-7 w-full rounded-[4px] sm:h-10"
              style={{ backgroundImage: "var(--preview-chart-gradient)" }}
            />
            <div
              className="h-3 w-3/4 rounded-[4px] sm:h-4"
              style={{ backgroundColor: "var(--palette-emerald-500)" }}
            />
          </div>
        ) : (
          <div className="mt-2.5 space-y-1.5 sm:space-y-2">
            <div
              className="h-2 w-full rounded-[3px]"
              style={{ backgroundColor: "var(--palette-slate-preview-bar)" }}
            />
            <div
              className="h-1.5 w-3/4 rounded-[3px]"
              style={{ backgroundColor: "var(--palette-slate-track)" }}
            />
            <div
              className="h-1.5 w-5/6 rounded-[3px]"
              style={{ backgroundColor: "var(--palette-slate-track)" }}
            />
            <div
              className="hidden h-1.5 w-2/3 rounded-[3px] sm:block"
              style={{ backgroundColor: "var(--border-subtle)" }}
            />
          </div>
        )}
      </div>

      <div
        className="font-mono-tabular flex items-center justify-between text-[9px]"
        style={{ color: "var(--text-secondary)" }}
      >
        <span>A4</span>
        <span>p.{pageNum}</span>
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
  bwRate,
  colorRate,
  onToggle,
}: {
  doc: ParsedPdfDocument;
  pageNum: number;
  included: boolean;
  isColor: boolean;
  supportsColor: boolean;
  bwRate: number;
  colorRate: number;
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
          void renderPdfPageToCanvas(doc.proxy, pageNum, canvasRef.current, 240);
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
      aria-pressed={included ? isColor : undefined}
      aria-label={`Page ${pageNum}, ${!included ? "excluded" : isColor ? "Full Color" : "Grayscale Black and White"}`}
      className="thumb-card-motion focus-ring flex flex-col rounded-[14px] border p-2 text-left disabled:cursor-default sm:p-2.5"
      style={{
        backgroundColor: !included
          ? "var(--bg-surface)"
          : isColor
            ? "var(--bg-highlight)"
            : "var(--bg-surface)",
        borderColor: !included
          ? "var(--border-subtle)"
          : isColor
            ? "var(--action-primary)"
            : "var(--border-strong)",
        opacity: included ? 1 : 0.45,
        boxShadow: !included
          ? "none"
          : isColor
            ? "var(--shadow-soft-button)"
            : "var(--shadow-card)",
      }}
    >
      {/* Concentric Inner A4 Sheet — compact height on desktop so 6 pages (2x3) fit in 1 viewport */}
      <div
        className="relative aspect-[210/270] w-full overflow-hidden rounded-[8px] border lg:aspect-auto lg:h-[170px] xl:h-[185px]"
        style={{
          borderColor: isColor && included ? "var(--border-sky)" : "var(--border-subtle)",
          backgroundColor: "var(--bg-surface)",
        }}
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

      {/* Full-Width FigCraft Status & Price Footer Bar (PC-02 Frame 348/364 & MOB-02 Frame 443/449) */}
      {!included ? (
        <div
          className="mt-2 flex h-6 w-full items-center justify-center gap-1 rounded-[6px] px-2 text-[10px] font-semibold"
          style={{
            backgroundColor: "var(--bg-elevated)",
            color: "var(--text-secondary)",
          }}
        >
          <Prohibit size={11} aria-hidden="true" />
          <span>Skipped</span>
        </div>
      ) : isColor ? (
        <div
          className="mt-2 flex h-6 w-full items-center justify-between rounded-[6px] px-2 text-[10px] font-bold text-white sm:text-[11px]"
          style={{ backgroundColor: "var(--action-primary)" }}
        >
          <span className="truncate">
            <span className="sm:hidden">Color</span>
            <span className="hidden sm:inline">◆ Full Color</span>
          </span>
          <span className="font-mono-tabular shrink-0">{formatPhp(colorRate)}</span>
        </div>
      ) : (
        <div
          className="mt-2 flex h-6 w-full items-center justify-between rounded-[6px] px-2 text-[10px] font-semibold sm:text-[11px]"
          style={{
            backgroundColor: "var(--bg-elevated)",
            color: "var(--text-primary)",
          }}
        >
          <span className="truncate">
            <span className="sm:hidden">B&amp;W</span>
            <span className="hidden sm:inline">● Grayscale B&amp;W</span>
          </span>
          <span className="font-mono-tabular shrink-0">{formatPhp(bwRate)}</span>
        </div>
      )}
    </button>
  );
}

export function PagePreviewGrid({
  doc,
  selectedPages,
  colorPages,
  supportsColor,
  bwRate,
  colorRate,
  onTogglePageColor,
}: PagePreviewGridProps) {
  const pages = Array.from({ length: doc.totalPages }, (_, idx) => idx + 1);

  return (
    <div
      className="rounded-[14px] border p-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:p-3.5"
      style={{
        backgroundColor: "var(--palette-slate-50)",
        borderColor: "var(--border-strong)",
      }}
    >
      {/* Mobile FigCraft prompt caption (MOB-02 Frame 439) */}
      <div
        className="mb-2.5 text-[11px] font-bold tracking-wide uppercase sm:hidden"
        style={{ color: "var(--text-primary)" }}
      >
        {supportsColor
          ? "Tap any A4 sheet to toggle B&W vs. Color"
          : "Black & White Only (Color disabled by operator)"}
      </div>

      {/* 3-Column A4 Sheet Grid on both Mobile (MOB-02) and Desktop (PC-02) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {pages.map((pageNum) => (
          <PageThumbCard
            key={pageNum}
            doc={doc}
            pageNum={pageNum}
            included={selectedPages.has(pageNum)}
            isColor={colorPages.has(pageNum)}
            supportsColor={supportsColor}
            bwRate={bwRate}
            colorRate={colorRate}
            onToggle={() => onTogglePageColor(pageNum)}
          />
        ))}
      </div>
    </div>
  );
}
