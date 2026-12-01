import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowCounterClockwise, FilePdf } from "@phosphor-icons/react";
import type { PaymentMethod } from "@shared/contracts/types";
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

export function PrintStudioPage() {
  const { config, publicQueue, rememberTicket, refreshAll } = useAuth();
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
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("coins");
  const [submitting, setSubmitting] = useState(false);

  const isOfflineCoinOnly = publicQueue.machine_status === "offline_coin_only";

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
    setRangeMode("all");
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

  const effectivePayment: PaymentMethod = isOfflineCoinOnly ? "coins" : paymentMethod;

  const summary = useMemo(
    () =>
      computePriceSummary({
        bwPages,
        colorPages,
        copies,
        bwRate: config.bw_price_per_page,
        colorRate: config.color_price_per_page,
        paymentMethod: effectivePayment,
      }),
    [bwPages, colorPages, copies, config.bw_price_per_page, config.color_price_per_page, effectivePayment],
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

  const handleProceedCheckout = async () => {
    if (!doc || rangeResult.error || summary.selectedCount === 0) return;
    setSubmitting(true);
    setUploadError(null);
    try {
      if (effectivePayment === "cashless") {
        // Online e-wallet: keep PDF in browser IndexedDB until payment confirms (Principle III)
        const stagingKey = `pending_${Date.now()}`;
        if (rawFile) {
          await saveStagedPdfBuffer(stagingKey, rawFile);
        }
        navigate("/checkout", {
          state: {
            mode: "cashless_prepay",
            stagingKey,
            rawFile,
            draft: {
              filename: doc.filename,
              total_pdf_pages: doc.totalPages,
              bw_pages: bwPages,
              color_pages: colorPages,
              copies,
              payment_method: "cashless" as const,
            },
            summary,
          },
        });
      } else {
        // Walk-in coin staging: issue Queue ID + 6-char Job PIN immediately
        const stagedJob = await apiClient.stagePreview({
          filename: doc.filename,
          total_pdf_pages: doc.totalPages,
          bw_pages: bwPages,
          color_pages: colorPages,
          copies,
          payment_method: "coins",
          mark_paid: false,
        });
        rememberTicket(stagedJob);
        await refreshAll();
        navigate("/checkout", {
          state: {
            mode: "coins_ticket",
            job: stagedJob,
          },
        });
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not stage print job.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-28 sm:px-6 lg:pb-10">
      <div className="mb-5">
        <PrivacyNoticeCard />
      </div>

      {!doc ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <FileUploadZone
              maxUploadMb={config.max_upload_mb}
              parsing={parsing}
              error={uploadError}
              showSampleButton={IS_CLOUD_DEMO}
              onSelectFile={handleSelectFile}
              onLoadSample={handleLoadSample}
            />
          </div>

          <div className="lg:col-span-4">
            <div className="surface-card flex h-full flex-col justify-between p-5">
              <div>
                <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
                  Current Kiosk Rates
                </h2>
                <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                  Synced live from the kiosk operator configuration.
                </p>

                <div className="mt-4 space-y-2.5">
                  <div className="surface-well flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                      A4 Black &amp; White
                    </span>
                    <span className="font-mono-tabular text-base font-bold" style={{ color: "var(--text-primary)" }}>
                      {formatPhp(config.bw_price_per_page)} / pg
                    </span>
                  </div>
                  <div className="surface-well flex items-center justify-between px-3.5 py-2.5">
                    <span className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                      A4 Color
                    </span>
                    <span className="font-mono-tabular text-base font-bold" style={{ color: "var(--text-brand)" }}>
                      {config.supports_color ? `${formatPhp(config.color_price_per_page)} / pg` : "Disabled"}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="mt-5 rounded-[14px] border p-3.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: "var(--bg-highlight)",
                  borderColor: "var(--border-sky)",
                  color: "var(--text-secondary)",
                }}
              >
                <strong style={{ color: "var(--text-brand)" }}>Walk-In Coin Tip:</strong> Stage your PDF
                here, receive your private 6-character Job PIN, and enter it at the kiosk touchscreen within
                2 minutes.
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left 65%: Document Bar + Paper Desk Well */}
          <div className="space-y-4 lg:col-span-8">
            <div className="surface-card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
                  style={{
                    backgroundColor: "var(--bg-highlight)",
                    color: "var(--action-primary)",
                  }}
                >
                  <FilePdf size={22} weight="duotone" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    {doc.filename}
                  </div>
                  <div className="font-mono-tabular text-xs" style={{ color: "var(--text-secondary)" }}>
                    {doc.totalPages} pages • {(doc.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDoc(null);
                  setRawFile(null);
                }}
                className="tactile-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--bg-well)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <ArrowCounterClockwise size={14} weight="bold" />
                Change PDF
              </button>
            </div>

            <PagePreviewGrid
              doc={doc}
              selectedPages={selectedPageSet}
              colorPages={effectiveColorSet}
              supportsColor={config.supports_color}
              onTogglePageColor={handleTogglePageColor}
            />
          </div>

          {/* Right 35%: Sticky Configuration & Soft Sky Total Dock */}
          <div className="lg:col-span-4">
            <div className="surface-card sticky top-20 space-y-5 p-5">
              <PrintSettingsPanel
                config={config}
                totalPages={doc.totalPages}
                rangeMode={rangeMode}
                customRangeInput={customRangeInput}
                rangeError={rangeResult.error}
                colorMode={colorMode}
                copies={copies}
                paymentMethod={effectivePayment}
                isOfflineCoinOnly={isOfflineCoinOnly}
                onRangeModeChange={setRangeMode}
                onCustomRangeChange={setCustomRangeInput}
                onColorModeChange={setColorMode}
                onCopiesChange={setCopies}
                onPaymentMethodChange={setPaymentMethod}
              />

              {uploadError && (
                <div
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

              <PriceSummaryBar
                summary={summary}
                bwRate={config.bw_price_per_page}
                colorRate={config.color_price_per_page}
                copies={copies}
                paymentMethod={effectivePayment}
                disabled={Boolean(rangeResult.error) || summary.selectedCount === 0}
                submitting={submitting}
                onProceed={handleProceedCheckout}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
