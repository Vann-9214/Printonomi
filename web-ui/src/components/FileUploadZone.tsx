import React, { useRef, useState } from "react";
import { CloudArrowUp, FilePdf, Sparkle, WarningCircle } from "@phosphor-icons/react";

interface FileUploadZoneProps {
  maxUploadMb: number;
  parsing: boolean;
  error: string | null;
  showSampleButton?: boolean;
  onSelectFile: (file: File) => void;
  onLoadSample?: () => void;
}

export function FileUploadZone({
  maxUploadMb,
  parsing,
  error,
  showSampleButton = false,
  onSelectFile,
  onLoadSample,
}: FileUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onSelectFile(files[0]);
  };

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Outer White Card (PC-01 Frame 56 / MOB-01 Frame 191) */}
      <div
        className="flex flex-1 flex-col rounded-[20px] border p-3.5 sm:p-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        {/* Concentric Inner Dashed Drop Well (PC-01 Frame 57: #EEF7FD, #7CC4EE dashed) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className="focus-ring flex min-h-[280px] flex-1 cursor-pointer flex-col items-center justify-center rounded-[14px] border-2 border-dashed px-5 py-7 text-center transition-[background-color,border-color] duration-150 ease-out sm:min-h-[340px] sm:px-8 xl:min-h-[420px]"
          style={{
            backgroundColor: dragging ? "var(--bg-highlight)" : "var(--palette-slate-50)",
            borderColor: dragging ? "var(--action-primary)" : "var(--border-sky)",
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = "";
            }}
          />

          <div
            className="mb-5 flex h-[68px] w-[68px] items-center justify-center rounded-[16px] sm:h-[72px] sm:w-[72px]"
            style={{
              backgroundColor: "var(--bg-highlight)",
              border: "1px solid var(--palette-blue-100)",
              color: "var(--text-brand)",
            }}
          >
            {parsing ? (
              <FilePdf size={34} weight="duotone" aria-hidden="true" />
            ) : (
              <CloudArrowUp size={34} weight="duotone" aria-hidden="true" />
            )}
          </div>

          <h2
            className="heading-balance text-lg font-bold tracking-tight sm:text-[22px]"
            style={{ color: "var(--text-primary)" }}
          >
            {parsing ? (
              "Reading PDF pages locally..."
            ) : (
              <>
                <span className="sm:hidden">Tap to Select A4 PDF</span>
                <span className="hidden sm:inline">Drag &amp; Drop your A4 PDF document here</span>
              </>
            )}
          </h2>

          <p
            className="body-pretty mt-1.5 max-w-lg text-xs leading-relaxed sm:text-sm"
            style={{ color: "var(--text-secondary)" }}
          >
            <span className="sm:hidden">
              Strictly .PDF • Max{" "}
              <span className="font-mono-tabular font-semibold">{maxUploadMb} MB</span>
            </span>
            <span className="hidden sm:inline">
              Instant local browser page count &amp; thumbnail rendering — zero upload wait time
            </span>
          </p>

          {/* Desktop Format Badges (PC-01 Frame 59) */}
          <div className="mt-4 hidden items-center justify-center gap-2 sm:flex">
            <span
              className="rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              Strictly .PDF
            </span>
            <span
              className="font-mono-tabular rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              A4 Paper • Max {maxUploadMb} MB
            </span>
          </div>

          <div className="mt-6 flex w-full max-w-[320px] flex-col items-center justify-center gap-2.5 sm:max-w-none sm:flex-row">
            <span
              className="tactile-press inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] px-6 text-sm font-bold text-white sm:w-auto"
              style={{
                backgroundColor: "var(--action-primary)",
                boxShadow: "var(--shadow-soft-button)",
              }}
            >
              <FilePdf size={18} weight="bold" aria-hidden="true" />
              <span className="sm:hidden">Choose PDF File from Phone</span>
              <span className="hidden sm:inline">Browse &amp; Select PDF Document</span>
            </span>

            {showSampleButton && onLoadSample && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLoadSample();
                }}
                className="tactile-press focus-ring inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] border px-4 text-sm font-semibold sm:w-auto"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-sky)",
                  color: "var(--text-brand)",
                }}
              >
                <Sparkle size={17} weight="duotone" aria-hidden="true" />
                Try Sample 6-Page PDF
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="animate-enter flex items-center gap-2.5 rounded-[12px] border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--status-error-bg)",
            borderColor: "var(--status-error-border)",
            color: "var(--status-error-text)",
          }}
        >
          <WarningCircle size={18} weight="fill" className="shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
