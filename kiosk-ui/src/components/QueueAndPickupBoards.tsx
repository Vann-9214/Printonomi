import { CheckCircle, Printer, Queue } from "@phosphor-icons/react";
import type { PublicQueueSnapshot } from "@shared/contracts/types";

interface QueueAndPickupBoardsProps {
  queue: PublicQueueSnapshot;
}

export function QueueAndPickupBoards({ queue }: QueueAndPickupBoardsProps) {
  const pct =
    queue.now_printing && queue.now_printing.expected_sheets > 0
      ? Math.min(
          100,
          Math.round((queue.now_printing.dispensed_sheets / queue.now_printing.expected_sheets) * 100),
        )
      : 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* Now Printing Hero */}
      <div
        className="shrink-0 rounded-[20px] p-5 text-white"
        style={{
          backgroundColor: "var(--action-primary)",
          boxShadow: "var(--shadow-elevated)",
        }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-90">
            <Printer size={18} weight="bold" />
            {queue.now_printing?.status === "paused" ? "Paused — Printing Halted" : "Now Printing"}
          </span>
          <span className="font-mono-tabular text-xs font-semibold opacity-90">
            Active Queue: {queue.summary.active_jobs_count}
          </span>
        </div>

        {queue.now_printing ? (
          <div className="mt-2">
            <div className="flex items-baseline justify-between">
              <div
                className="font-mono-tabular font-bold tracking-tight"
                style={{ fontSize: "var(--kiosk-hero-font)" }}
              >
                {queue.now_printing.queue_id}
              </div>
              <div className="font-mono-tabular text-lg font-bold">
                {queue.now_printing.dispensed_sheets} / {queue.now_printing.expected_sheets} sheets
              </div>
            </div>
            <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white"
                style={{ width: `${pct}%`, transition: "width 200ms ease-out" }}
              />
            </div>
          </div>
        ) : (
          <div className="mt-3 text-base font-medium opacity-95">
            Printer idle — enter your 6-character Job PIN on the right to pay and start printing.
          </div>
        )}
      </div>

      {/* Bottom Split: Up Next FIFO + Ready for Pick-Up Chute */}
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-4">
        {/* Up Next FIFO */}
        <div className="surface-card flex min-h-0 flex-col p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              <Queue size={18} weight="duotone" style={{ color: "var(--action-primary)" }} />
              Up Next (FIFO)
            </h2>
            <span className="font-mono-tabular text-xs font-bold" style={{ color: "var(--text-secondary)" }}>
              {queue.queued.length} waiting
            </span>
          </div>

          <div className="flex flex-1 flex-col gap-2 overflow-hidden">
            {queue.queued.length === 0 ? (
              <div className="surface-well flex flex-1 items-center justify-center p-4 text-center text-xs" style={{ color: "var(--text-secondary)" }}>
                Queue is clear
              </div>
            ) : (
              queue.queued.slice(0, 5).map((item) => (
                <div
                  key={item.queue_id}
                  className="surface-well flex items-center justify-between px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="font-mono-tabular flex h-7 w-7 items-center justify-center rounded-[8px] bg-white text-xs font-bold"
                      style={{ border: "1px solid var(--border-subtle)", color: "var(--text-secondary)" }}
                    >
                      #{item.position}
                    </span>
                    <span
                      className="font-mono-tabular font-bold"
                      style={{ fontSize: "var(--kiosk-queue-font)", color: "var(--text-primary)" }}
                    >
                      {item.queue_id}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    {item.expected_sheets} sh
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Ready for Pick-Up */}
        <div className="surface-card flex min-h-0 flex-col p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              <CheckCircle size={18} weight="fill" style={{ color: "var(--status-ready-dot)" }} />
              Ready for Pick-Up
            </h2>
            <span className="font-mono-tabular text-xs font-bold" style={{ color: "var(--status-ready-text)" }}>
              {queue.ready_for_pickup.length} ready
            </span>
          </div>

          {queue.ready_for_pickup.length === 0 ? (
            <div className="surface-well flex flex-1 items-center justify-center p-4 text-center text-xs" style={{ color: "var(--text-secondary)" }}>
              No completed bundles in chute
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 overflow-hidden">
              {queue.ready_for_pickup.slice(0, 6).map((item) => (
                <div
                  key={item.queue_id}
                  className="flex flex-col justify-center rounded-[14px] border p-3"
                  style={{
                    backgroundColor: "var(--status-ready-bg)",
                    borderColor: "var(--status-ready-border)",
                  }}
                >
                  <span
                    className="font-mono-tabular font-bold"
                    style={{
                      fontSize: "var(--kiosk-queue-font)",
                      color: "var(--status-ready-text)",
                    }}
                  >
                    {item.queue_id}
                  </span>
                  <span className="text-[11px] font-semibold" style={{ color: "var(--palette-emerald-600)" }}>
                    Claim in chute
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
