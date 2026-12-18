import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowCounterClockwise, ArrowLeft } from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { PrivacyNoticeCard } from "../components/PrivacyNoticeCard";
import { FileUploadZone } from "../components/FileUploadZone";
import { PagePreviewGrid } from "../components/PagePreviewGrid";
import { PrintSettingsPanel } from "../components/PrintSettingsPanel";
import { PriceSummaryBar } from "../components/PriceSummaryBar";
import {
  createPortfolioSamplePdf,
  parsePdfFile,
  type ParsedPdfDocument,
} from "../lib/pdfParser";
import { computePriceSummary, formatPhp, parsePageRange } from "../lib/pageRange";
import { apiClient, IS_CLOUD_DEMO } from "../lib/apiClient";
import { saveStagedPdfBuffer } from "../lib/indexedDbStaging";

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PrintStudioPage() {
  const { user, config } = useAuth();
  const navigate = useNavigate();

  const [doc, setDoc] = useState<ParsedPdfDocument | null>(null);
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [rangeMode, setRangeMode] = useState<"all" | "custom">("all");
  const [customRangeInput, setCustomRangeInput] = useState("1-5, 6");
  const [colorMode, setColorMode] = useState<"all_bw" | "all_color" | "custom">("all_bw");
  const [customColorPages, setCustomColorPages] = useState<Set<number>>(new Set());
  const [copies, setCopies] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const handleSelectFile = async (file: File) => {
    setUploadError(null);
    setParsing(true);
    try {
      const parsed = await parsePdfFile(file, config.max_upload_mb);
      if (!IS_CLOUD_DEMO) {
        // Server-side independent %PDF- & pypdf check (FR-014)
        await apiClient.validatePdfServer(file);
      }
      setDoc(parsed);
      setRawFile(file);
      setRangeMode("all");
      setCustomRangeInput(`1-${parsed.totalPages}`);
      setColorMode("all_bw");
      setCustomColorPages(new Set());
      setCopies(1);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to parse PDF.");
    } finally {
      setParsing(false);
    }
  };

  const handleLoadSample = () => {
    const sample = createPortfolioSamplePdf();
    setDoc(sample);
    setRawFile(null);
    setRangeMode("custom");
    setCustomRangeInput("1-5, 6");
    setColorMode(config.supports_color ? "custom" : "all_bw");
    setCustomColorPages(config.supports_color ? new Set([6]) : new Set());
    setCopies(2);
    setUploadError(null);
  };

  const rangeResult = useMemo(() => {
    if (!doc) return { pages: [] as number[], error: null };
    return parsePageRange(rangeMode === "all" ? "all" : customRangeInput, doc.totalPages);
  }, [doc, rangeMode, customRangeInput]);

  const selectedPageSet = useMemo(() => new Set(rangeResult.pages), [rangeResult.pages]);

  const effectiveColorSet = useMemo(() => {
    if (!config.supports_color) return new Set<number>();
    if (colorMode === "all_bw") return new Set<number>();
    if (colorMode === "all_color") return new Set(rangeResult.pages);
    return new Set(rangeResult.pages.filter((p) => customColorPages.has(p)));
  }, [config.supports_color, colorMode, rangeResult.pages, customColorPages]);

  const bwPages = useMemo(
    () => rangeResult.pages.filter((p) => !effectiveColorSet.has(p)),
    [rangeResult.pages, effectiveColorSet],
  );
  const colorPages = useMemo(
    () => rangeResult.pages.filter((p) => effectiveColorSet.has(p)),
    [rangeResult.pages, effectiveColorSet],
  );

  // Studio pricing reflects exact document sheet cost; online cover sheet (+1 free) is added in Checkout
  const summary = useMemo(
    () =>
      computePriceSummary({
        bwPages,
        colorPages,
        copies,
        bwRate: config.bw_price_per_page,
        colorRate: config.color_price_per_page,
        paymentMethod: "coins",
      }),
    [bwPages, colorPages, copies, config.bw_price_per_page, config.color_price_per_page],
  );

  const handleTogglePageColor = (pageNum: number) => {
    if (!config.supports_color) return;
    setColorMode("custom");
    setCustomColorPages((prev) => {
      const next = new Set(colorMode === "all_color" ? rangeResult.pages : prev);
      if (next.has(pageNum)) next.delete(pageNum);
      else next.add(pageNum);
      return next;
    });
  };

  // Matches FigCraft PC-02 -> PC-03A/03B: Checkout modal lets users pick/switch Walk-In Coins vs Online E-Wallet
  const handleProceedCheckout = async () => {
    if (!doc || rangeResult.error || summary.selectedCount === 0) return;
    setSubmitting(true);
    setUploadError(null);
    try {
      const stagingKey = `pending_${Date.now()}`;
      if (rawFile) {
        await saveStagedPdfBuffer(stagingKey, rawFile);
      }
      navigate("/checkout", {
        state: {
          stagingKey,
          rawFile,
          draft: {
            filename: doc.filename,
            total_pdf_pages: doc.totalPages,
            bw_pages: bwPages,
            color_pages: colorPages,
            copies,
            payment_method: "coins" as const,
          },
          summary,
        },
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not open checkout.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetDoc = () => {
    setDoc(null);
    setRawFile(null);
    setUploadError(null);
  };

  // =========================================================================
  // STATE 1: UPLOAD VIEW (PC-01 / PC-G1 & MOB-01 / MOB-G1)
  // =========================================================================
  if (!doc) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-4 pb-24 sm:px-8 lg:h-full lg:px-12 lg:py-4">
        {/* Mobile 1-Row Rate Strip (MOB-01 Frame 190) */}
        <div className="mb-3 space-y-3 lg:hidden">
          <PrivacyNoticeCard />
          <div
            className="flex h-[42px] items-center justify-between rounded-[12px] border px-4 text-xs font-bold"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <span className="font-mono-tabular" style={{ color: "var(--text-primary)" }}>
              A4 B&amp;W: {formatPhp(config.bw_price_per_page)}/pg
            </span>
            <span className="font-mono-tabular" style={{ color: "var(--action-primary)" }}>
              Color:{" "}
              {config.supports_color ? `${formatPhp(config.color_price_per_page)}/pg` : "Off"}
            </span>
          </div>
          <FileUploadZone
            maxUploadMb={config.max_upload_mb}
            parsing={parsing}
            error={uploadError}
            showSampleButton={IS_CLOUD_DEMO}
            onSelectFile={handleSelectFile}
            onLoadSample={handleLoadSample}
          />
        </div>

        {/* Desktop 2-Column Asymmetric Layout (PC-01: Exact 100% viewport fit, 0 scroll) */}
        <div className="hidden h-full gap-5 lg:grid lg:grid-cols-12">
          <div className="flex min-h-0 flex-col gap-3.5 lg:col-span-8">
            <PrivacyNoticeCard />
            <FileUploadZone
              maxUploadMb={config.max_upload_mb}
              parsing={parsing}
              error={uploadError}
              showSampleButton={IS_CLOUD_DEMO}
              onSelectFile={handleSelectFile}
              onLoadSample={handleLoadSample}
            />
          </div>

          <aside className="min-h-0 lg:col-span-4">
            <div
              className="flex h-full flex-col justify-between rounded-[20px] border p-5"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                boxShadow: "var(--shadow-elevated)",
              }}
            >
              <div className="space-y-4">
                <div>
                  <h2
                    className="heading-balance text-[18px] font-bold tracking-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Print Configuration &amp; Live Rates
                  </h2>
                  <p
                    className="body-pretty mt-1.5 text-xs leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Select a PDF on the left to unlock custom page selection, per-page B&amp;W vs.
                    Color toggles, and duplicate copy sets.
                  </p>
                </div>

                {/* Grouped Live Rates Box (PC-01 Frame 503) */}
                <div
                  className="space-y-2.5 rounded-[14px] border p-4"
                  style={{
                    backgroundColor: "var(--palette-slate-50)",
                    borderColor: "var(--border-strong)",
                  }}
                >
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                      A4 Black &amp; White
                    </span>
                    <span
                      className="font-mono-tabular font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {formatPhp(config.bw_price_per_page)} / page
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold" style={{ color: "var(--action-primary)" }}>
                      A4 Full Color ({config.supports_color ? "Enabled" : "Disabled"})
                    </span>
                    <span
                      className="font-mono-tabular font-bold"
                      style={{ color: "var(--action-primary)" }}
                    >
                      {config.supports_color ? `${formatPhp(config.color_price_per_page)} / page` : "Off"}
                    </span>
                  </div>
                </div>

                {/* Account Perks vs Guest Mode Box (PC-01 vs PC-G1 Frame 506) */}
                <div
                  className="rounded-[14px] border p-4"
                  style={{
                    backgroundColor: "var(--palette-slate-50)",
                    borderColor: "var(--border-strong)",
                  }}
                >
                  <div
                    className="text-[13px] font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {user ? "Signed-In Account Perks Active" : "Guest Mode Active (No Account)"}
                  </div>
                  <p
                    className="body-pretty mt-1.5 text-xs leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {user
                      ? "Active jobs & PINs auto-save to My Jobs • Metadata receipts saved in History (PDF bytes auto-purged) • 2-minute walk-in coin window or online e-wallet sandbox checkout."
                      : "No login needed. Save your 6-char Job PIN at checkout to pay at the kiosk or cancel — zero print history is stored."}
                  </p>
                </div>
              </div>

              {/* Bottom Locked Soft-Sky Checkout Dock (PC-01 Frame 507) */}
              <div
                className="mt-6 rounded-[16px] border p-4"
                style={{
                  backgroundColor: "var(--bg-highlight)",
                  borderColor: "var(--palette-blue-100)",
                }}
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    Estimated Total (0 sheets)
                  </span>
                  <span
                    className="font-mono-tabular text-2xl font-bold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    ₱0.00
                  </span>
                </div>
                <div
                  className="mt-3 flex h-12 w-full items-center justify-center rounded-[10px] border text-[13px] font-semibold"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Select a PDF Document to Unlock Checkout
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STATE 2: PDF CONFIGURED WORKSPACE (PC-02 / PC-G2 & MOB-02 / MOB-G2)
  // =========================================================================
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-4 pb-28 sm:px-8 lg:h-full lg:px-12 lg:py-4">
      {/* Mobile Compact Document Sub-Header (MOB-02 Frame 436) */}
      <div
        className="mb-3 flex h-[48px] items-center justify-between gap-2 rounded-[14px] border px-3.5 md:hidden"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-strong)",
        }}
      >
        <button
          type="button"
          onClick={handleResetDoc}
          className="tactile-press focus-ring flex min-w-0 items-center gap-1.5 rounded-[8px] text-sm font-bold"
          style={{ color: "var(--text-primary)" }}
        >
          <ArrowLeft size={16} weight="bold" className="shrink-0" aria-hidden="true" />
          <span className="truncate">{doc.filename}</span>
        </button>
        <span
          className="font-mono-tabular shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold"
          style={{
            backgroundColor: "var(--bg-highlight)",
            color: "var(--text-brand)",
          }}
        >
          {doc.totalPages} A4 pgs
        </span>
      </div>

      <div className="grid gap-5 lg:h-full lg:grid-cols-12">
        {/* Left Studio Card (PC-02 Frame 337: Unified Doc Header + Color Mode Switch + Paper Desk Well) */}
        <section
          className="animate-enter space-y-3 lg:col-span-8 lg:flex lg:min-h-0 lg:flex-col lg:space-y-0 lg:gap-3 lg:rounded-[20px] lg:border lg:p-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-strong)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          {/* Desktop Unified Document Header + Color Segmented Switch (PC-02 Frame 338) */}
          <div className="hidden flex-wrap items-center justify-between gap-3 md:flex">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1
                  className="truncate text-[17px] font-bold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  {doc.filename}{" "}
                  <span
                    className="font-mono-tabular text-sm font-semibold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    ({doc.totalPages} A4 Pages • {formatFileSize(doc.sizeBytes)})
                  </span>
                </h1>
                <button
                  type="button"
                  onClick={handleResetDoc}
                  className="tactile-press focus-ring inline-flex h-8 shrink-0 items-center gap-1 rounded-[8px] border px-2.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: "var(--palette-slate-50)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <ArrowCounterClockwise size={13} weight="bold" aria-hidden="true" />
                  Change PDF
                </button>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                {config.supports_color
                  ? `Click any A4 sheet below to toggle B&W (${formatPhp(config.bw_price_per_page)}) vs. Color (${formatPhp(config.color_price_per_page)}), or type custom pages on the right.`
                  : "Color printing is currently disabled by the operator — all sheets print in Grayscale B&W."}
              </p>
            </div>

            {/* Segmented Color Mode Bar (PC-02 Frame 340) */}
            <div
              className="inline-flex h-[36px] items-center gap-1 rounded-[10px] p-1"
              style={{ backgroundColor: "var(--bg-elevated)" }}
            >
              {(
                [
                  { id: "all_bw", label: "All B&W", disabled: false },
                  { id: "all_color", label: "All Color", disabled: !config.supports_color },
                  { id: "custom", label: "Custom Per-Page", disabled: !config.supports_color },
                ] as const
              ).map((item) => {
                const active = colorMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.disabled}
                    onClick={() => setColorMode(item.id)}
                    className="tab-pill-transition focus-ring rounded-[7px] px-3 py-1 text-xs font-semibold whitespace-nowrap disabled:opacity-40"
                    style={{
                      backgroundColor: active ? "var(--bg-surface)" : "transparent",
                      color: active ? "var(--action-primary)" : "var(--text-secondary)",
                      boxShadow: active ? "var(--shadow-pill)" : "none",
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <PagePreviewGrid
            doc={doc}
            selectedPages={selectedPageSet}
            colorPages={effectiveColorSet}
            supportsColor={config.supports_color}
            bwRate={config.bw_price_per_page}
            colorRate={config.color_price_per_page}
            onTogglePageColor={handleTogglePageColor}
          />

          {/* Mobile Color Mode Segmented Bar (MOB-02 Frame 450) */}
          <div
            className="grid h-12 grid-cols-3 gap-1 rounded-[12px] p-1 md:hidden"
            style={{ backgroundColor: "var(--palette-slate-track)" }}
          >
            {(
              [
                { id: "all_bw", label: "All B&W", disabled: false },
                { id: "all_color", label: "All Color", disabled: !config.supports_color },
                { id: "custom", label: "Custom Mode", disabled: !config.supports_color },
              ] as const
            ).map((item) => {
              const active = colorMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => setColorMode(item.id)}
                  className="tab-pill-transition focus-ring flex items-center justify-center rounded-[8px] text-xs font-bold disabled:opacity-40"
                  style={{
                    backgroundColor: active ? "var(--bg-surface)" : "transparent",
                    color: active ? "var(--action-primary)" : "var(--text-primary)",
                    boxShadow: active ? "var(--shadow-pill)" : "none",
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Sticky Settings & Pricing Dock (PC-02 Frame 365 & MOB-02 Cards) */}
        <aside className="min-h-0 lg:col-span-4">
          <div
            className="animate-enter flex flex-col justify-between space-y-3 lg:h-full lg:overflow-y-auto lg:rounded-[20px] lg:border lg:p-4"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
              boxShadow: "var(--shadow-elevated)",
            }}
          >
            <div className="space-y-4">
              <h2
                className="heading-balance hidden text-[18px] font-bold tracking-tight lg:block"
                style={{ color: "var(--text-primary)" }}
              >
                Print Settings &amp; Live Pricing
              </h2>

              <PrintSettingsPanel
                totalPages={doc.totalPages}
                selectedCount={summary.selectedCount}
                rangeMode={rangeMode}
                customRangeInput={customRangeInput}
                rangeError={rangeResult.error}
                copies={copies}
                perCopyTotal={summary.perCopyTotal}
                onRangeModeChange={setRangeMode}
                onCustomRangeChange={setCustomRangeInput}
                onCopiesChange={setCopies}
              />

              {uploadError && (
                <div
                  role="alert"
                  className="rounded-[10px] border px-3 py-2 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--status-error-bg)",
                    borderColor: "var(--status-error-border)",
                    color: "var(--status-error-text)",
                  }}
                >
                  {uploadError}
                </div>
              )}
            </div>

            {/* Desktop Soft-Sky Checkout Dock */}
            <div className="hidden md:block">
              <PriceSummaryBar
                summary={summary}
                bwRate={config.bw_price_per_page}
                colorRate={config.color_price_per_page}
                copies={copies}
                disabled={Boolean(rangeResult.error) || summary.selectedCount === 0}
                submitting={submitting}
                onProceed={handleProceedCheckout}
                variant="desktop"
              />
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Fixed Soft-Sky Sticky Checkout Bar (MOB-02 Frame 462 — sits cleanly above bottom nav) */}
      <PriceSummaryBar
        summary={summary}
        bwRate={config.bw_price_per_page}
        colorRate={config.color_price_per_page}
        copies={copies}
        disabled={Boolean(rangeResult.error) || summary.selectedCount === 0}
        submitting={submitting}
        onProceed={handleProceedCheckout}
        variant="mobile-sticky"
      />
    </div>
  );
}
