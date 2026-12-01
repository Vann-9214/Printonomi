import { ShieldCheck } from "@phosphor-icons/react";

interface PrivacyNoticeCardProps {
  compact?: boolean;
}

export function PrivacyNoticeCard({ compact = false }: PrivacyNoticeCardProps) {
  return (
    <div
      className="flex items-start gap-3 rounded-[14px] border px-4 py-3 text-xs leading-relaxed"
      style={{
        backgroundColor: "var(--bg-highlight)",
        borderColor: "var(--border-sky)",
        color: "var(--text-primary)",
      }}
    >
      <ShieldCheck
        size={20}
        weight="duotone"
        className="mt-0.5 shrink-0"
        style={{ color: "var(--action-primary)" }}
      />
      <div>
        <span className="font-semibold" style={{ color: "var(--text-brand)" }}>
          Data Privacy Act of 2012 (RA 10173) Notice:{" "}
        </span>
        <span style={{ color: "var(--text-secondary)" }}>
          {compact
            ? "Uploaded PDFs are used strictly for printing and purged immediately after completion, cancellation, or 2-minute timeout."
            : "Your PDF document is parsed locally in your browser first, transmitted strictly for printing, and permanently purged immediately upon print completion, cancellation, or expiry of the 2-minute walk-in coin window. Only anonymized receipt metadata is kept for signed-in history."}
        </span>
      </div>
    </div>
  );
}
