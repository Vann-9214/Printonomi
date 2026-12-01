import { CheckCircle, Clock, Printer, Queue, ShieldCheck } from "@phosphor-icons/react";
import type { PublicQueueSnapshot } from "@shared/contracts/types";

interface PublicQueueBoardProps {
  queue: PublicQueueSnapshot;
  ownedQueueIds: Set<string>;
}

export function PublicQueueBoard({ queue, ownedQueueIds }: PublicQueueBoardProps) {
  const pct =
    queue.now_printing && queue.now_printing.expected_sheets > 0
      ? Math.min(
          100,
          Math.round((queue.now_printing.dispensed_sheets / queue.now_printing.expected_sheets) * 100),
        )
      : 0;

  return (
    <div className="space-y-5">
      {/* Sanitized Privacy Ribbon */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border px-4 py-3 text-xs"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-crisp)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <div className="flex items-center gap-2 font-medium" style={{ color: "var(--text-secondary)" }}>
          <ShieldCheck size={18} weight="duotone" style={{ color: "var(--action-primary)" }} />
          <span>
            Sanitized Public Board — displays <strong style={{ color: "var(--text-primary)" }}>Queue IDs only</strong> (zero filenames, emails, or Job PINs).
          </span>
        </div>
        <div className="font-mono-tabular flex items-center gap-4 font-semibold" style={{ color: "var(--text-primary)" }}>
          <span>Active: {queue.summary.active_jobs_count}</span>
          <span>Est. Wait: ~{queue.summary.estimated_wait_minutes} min</span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Now Printing + Up Next FIFO */}
        <div className="space-y-5 lg:col-span-7">
          {/* Now Printing Hero */}
          <div
            className="rounded-[20px] p-5 text-white"
            style={{
              backgroundColor: "var(--action-primary)",
              boxShadow: "var(--shadow-elevated)",
            }}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-90">
                <Printer size={17} weight="bold" />
                {queue.now_printing?.status === "paused" ? "Printing Paused" : "Now Printing"}
              </span>
              {queue.now_printing && ownedQueueIds.has(queue.now_printing.queue_id) && (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
                  Yours
                </span>
              )}
            </div>

            {queue.now_printing ? (
              <div className="mt-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-mono-tabular text-4xl font-bold tracking-tight">
                    {queue.now_printing.queue_id}
                  </div>
                  <div className="font-mono-tabular text-sm font-semibold opacity-95">
                    {queue.now_printing.dispensed_sheets} / {queue.now_printing.expected_sheets} sheets
                  </div>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-white"
                    style={{ width: `${pct}%`, transition: "width 200ms ease-out" }}
                  />
                </div>
              </div>
            ) : (
              <div className="mt-3 py-2 text-sm opacity-90">
                Printer is currently idle and ready for the next paid job.
              </div>
            )}
          </div>

          {/* Up Next FIFO */}
          <div className="surface-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                <Queue size={18} weight="duotone" style={{ color: "var(--action-primary)" }} />
                Up Next (FIFO Paid Queue)
              </h2>
              <span className="font-mono-tabular text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                {queue.queued.length} waiting
              </span>
            </div>

            {queue.queued.length === 0 ? (
              <div className="surface-well px-4 py-6 text-center text-xs" style={{ color: "var(--text-secondary)" }}>
                No jobs waiting in queue. Paid print jobs start immediately.
              </div>
            ) : (
              <div className="space-y-2.5">
                {queue.queued.map((item) => {
                  const isYours = ownedQueueIds.has(item.queue_id);
                  return (
                    <div
                      key={item.queue_id}
                      className="flex items-center justify-between rounded-[14px] border px-4 py-3"
                      style={{
                        backgroundColor: isYours ? "var(--bg-highlight)" : "var(--bg-well)",
                        borderColor: isYours ? "var(--border-sky)" : "var(--border-subtle)",
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="font-mono-tabular flex h-7 w-7 items-center justify-center rounded-[8px] text-xs font-bold"
                          style={{
                            backgroundColor: isYours ? "var(--action-primary)" : "var(--bg-surface)",
                            color: isYours ? "#ffffff" : "var(--text-secondary)",
                            border: isYours ? "none" : "1px solid var(--border-subtle)",
                          }}
                        >
                          #{item.position}
                        </span>
                        <span className="font-mono-tabular text-base font-bold" style={{ color: "var(--text-primary)" }}>
                          {item.queue_id}
                        </span>
                        {isYours && (
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                            style={{ backgroundColor: "var(--action-primary)" }}
                          >
                            Yours
                          </span>
                        )}
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                        {item.expected_sheets} sheets
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Ready for Pick-Up Chute */}
        <div className="lg:col-span-5">
          <div className="surface-card h-full p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                <CheckCircle size={18} weight="fill" style={{ color: "var(--status-ready-dot)" }} />
                Ready for Pick-Up (Storage Chute)
              </h2>
              <span className="font-mono-tabular text-xs font-semibold" style={{ color: "var(--status-ready-text)" }}>
                {queue.ready_for_pickup.length} ready
              </span>
            </div>

            {queue.ready_for_pickup.length === 0 ? (
              <div className="surface-well px-4 py-8 text-center text-xs" style={{ color: "var(--text-secondary)" }}>
                No printed bundles waiting in the output chute right now.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
                {queue.ready_for_pickup.map((item) => {
                  const isYours = ownedQueueIds.has(item.queue_id);
                  return (
                    <div
                      key={item.queue_id}
                      className="rounded-[14px] border p-3.5"
                      style={{
                        backgroundColor: "var(--status-ready-bg)",
                        borderColor: isYours ? "var(--palette-emerald-500)" : "var(--status-ready-border)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="font-mono-tabular text-xl font-bold"
                          style={{ color: "var(--status-ready-text)" }}
                        >
                          {item.queue_id}
                        </span>
                        {isYours && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: "var(--palette-emerald-600)" }}
                          >
                            Yours
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-[11px]" style={{ color: "var(--palette-emerald-600)" }}>
                        <Clock size={12} />
                        Claim at chute
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
