import { ShieldCheck } from "@phosphor-icons/react";

interface PrivacyNoticeCardProps {
  compact?: boolean;
}

export function PrivacyNoticeCard({ compact = false }: PrivacyNoticeCardProps) {
  return (
    <div
      className="flex items-start gap-3.5 rounded-[14px] border px-4 py-3.5"
      style={{
        backgroundColor: "var(--bg-highlight)",
        borderColor: "var(--palette-blue-100)",
      }}
    >
      <div
        className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-white sm:flex"
        style={{ backgroundColor: "var(--action-primary)" }}
      >
        <ShieldCheck size={22} weight="bold" aria-hidden="true" />
      </div>

      <div className="min-w-0">
        <div
          className="text-[13px] font-bold sm:text-sm"
          style={{ color: "var(--text-brand)" }}
        >
          <span className="sm:hidden">RA 10173 Data Privacy Protection</span>
          <span className="hidden sm:inline">
            Data Privacy Notice (Republic Act No. 10173)
          </span>
        </div>
        <p
          className="body-pretty mt-0.5 text-xs leading-relaxed"
          style={{ color: "var(--text-brand)" }}
        >
          {compact ? (
            "PDFs parse locally on your device and are deleted from the kiosk immediately after printing."
          ) : (
            <>
              <span className="sm:hidden">
                PDFs parse locally on your phone and are deleted from the kiosk immediately after
                printing.
              </span>
              <span className="hidden sm:inline">
                Your PDF stays in browser memory until payment confirms (online) or during your
                2-minute walk-in coin window. Filenames never appear publicly, and PDFs purge
                immediately after printing.
              </span>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
