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
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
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
        className="tactile-press flex min-h-[260px] cursor-pointer flex-col items-center justify-center rounded-[20px] border-2 border-dashed px-6 py-10 text-center"
        style={{
          backgroundColor: dragging ? "var(--bg-highlight)" : "var(--bg-surface)",
          borderColor: dragging ? "var(--action-primary)" : "var(--border-strong)",
          boxShadow: "var(--shadow-card)",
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
          className="mb-4 flex h-16 w-16 items-center justify-center rounded-[16px]"
          style={{
            backgroundColor: "var(--bg-highlight)",
            border: "1px solid var(--border-sky)",
            color: "var(--action-primary)",
          }}
        >
          {parsing ? <FilePdf size={32} weight="duotone" /> : <CloudArrowUp size={32} weight="duotone" />}
        </div>
        <h2 className="text-lg font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
          {parsing ? "Reading PDF pages locally..." : "Drop your A4 PDF document here"}
        </h2>
        <p className="mt-1.5 max-w-md text-sm" style={{ color: "var(--text-secondary)" }}>
          or tap to browse from your phone or laptop. Parsed 100% in your browser before upload — up to{" "}
          <span className="font-mono-tabular font-semibold">{maxUploadMb} MB</span>.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <span
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-5 py-2.5 text-sm font-semibold text-white"
            style={{
              backgroundColor: "var(--action-primary)",
              boxShadow: "var(--shadow-soft-button)",
            }}
          >
            <FilePdf size={18} weight="bold" />
            Choose PDF File
          </span>

          {showSampleButton && onLoadSample && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLoadSample();
              }}
              className="tactile-press inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border px-4 py-2.5 text-sm font-semibold"
              style={{
                backgroundColor: "var(--bg-highlight)",
                borderColor: "var(--border-sky)",
                color: "var(--text-brand)",
              }}
            >
              <Sparkle size={17} weight="duotone" />
              Try Sample 6-Page PDF
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          className="animate-enter flex items-center gap-2.5 rounded-[12px] border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--status-error-bg)",
            borderColor: "var(--status-error-border)",
            color: "var(--status-error-text)",
          }}
        >
          <WarningCircle size={18} weight="fill" className="shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
