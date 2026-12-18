import { Check } from "@phosphor-icons/react";
import type { PublicQueueSnapshot } from "@shared/contracts/types";

interface PublicQueueBoardProps {
  queue: PublicQueueSnapshot;
  ownedQueueIds: Set<string>;
}

function formatMinutesAgo(iso: string): string {
  const diffMin = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (Number.isNaN(diffMin)) return "Ready";
  if (diffMin < 1) return "just now";
  return `${diffMin}m ago`;
}

export function PublicQueueBoard({ queue, ownedQueueIds }: PublicQueueBoardProps) {
  const pct =
    queue.now_printing && queue.now_printing.expected_sheets > 0
      ? Math.min(
          100,
          Math.round(
            (queue.now_printing.dispensed_sheets / queue.now_printing.expected_sheets) * 100,
          ),
        )
      : 0;

  const isOnline = queue.machine_status === "online_ready";
  const isOfflineCoin = queue.machine_status === "offline_coin_only";

  const healthLabel = isOnline
    ? "Online & Ready (A4 Loaded)"
    : isOfflineCoin
      ? "Offline Coin-Only Mode"
      : queue.machine_status === "paused_out_of_paper"
        ? "Queue Paused — Out of Paper"
        : queue.machine_status === "paused_paper_jam"
          ? "Queue Paused — Paper Jam"
          : "Printer Offline";

  const healthColor = isOnline
    ? "var(--palette-emerald-600)"
    : isOfflineCoin
      ? "var(--status-warn-text)"
      : "var(--status-error-text)";

  const healthDot = isOnline
    ? "var(--status-ready-dot)"
    : isOfflineCoin
      ? "var(--status-warn-dot)"
      : "var(--status-error-dot)";

  return (
    <div className="space-y-4 lg:flex lg:h-full lg:flex-col lg:space-y-0 lg:gap-4">
      {/* Mobile Sanitized Caption (MOB-05) */}
      <p
        className="body-pretty text-xs leading-relaxed lg:hidden"
        style={{ color: "var(--text-secondary)" }}
      >
        Public campus board — visible to everyone. Strictly sanitized (Queue IDs &amp; sheet counts
        only).
      </p>

      {/* Desktop Top 3-Card Metric Strip (PC-05 Frame 150) */}
      <div className="hidden shrink-0 grid-cols-3 gap-4 lg:grid">
        <div
          className="rounded-[18px] border p-4 xl:p-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: "var(--text-secondary)" }}
          >
            Kiosk Machine Health
          </div>
          <div
            className="mt-2 flex items-center gap-2 text-lg font-bold tracking-tight"
            style={{ color: healthColor }}
          >
            <span
              aria-hidden="true"
              className="live-dot h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: healthDot }}
            />
            <span className="truncate">{healthLabel}</span>
          </div>
        </div>

        <div
          className="rounded-[18px] border p-4 xl:p-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: "var(--text-secondary)" }}
          >
            Active Paid Queue Load
          </div>
          <div
            className="font-mono-tabular mt-2 text-lg font-bold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            {queue.summary.active_jobs_count} Job
            {queue.summary.active_jobs_count === 1 ? "" : "s"} • Est. Wait ~
            {queue.summary.estimated_wait_minutes} mins
          </div>
        </div>

        <div
          className="rounded-[18px] border p-4 xl:p-5"
          style={{
            backgroundColor: "var(--bg-highlight)",
            borderColor: "var(--palette-blue-100)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div
            className="text-[11px] font-bold tracking-wider uppercase"
            style={{ color: "var(--text-brand)" }}
          >
            RA 10173 Public Board Privacy
          </div>
          <p
            className="body-pretty mt-1.5 text-[13px] leading-snug font-medium"
            style={{ color: "var(--text-brand)" }}
          >
            Only Queue IDs &amp; sheet counts shown — zero names or PINs.
          </p>
        </div>
      </div>

      {/* Main Content Grid (PC-05 Frame 154: Left 8 cols Now Printing + FIFO | Right 4 cols Ready Chute) */}
      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
        {/* Left Column */}
        <div className="flex min-h-0 flex-col gap-4 lg:col-span-8">
          {/* Now Printing Brand-Blue Gradient Hero Card (PC-05 Frame 156 & MOB-05 Frame 221) */}
          <section
            className="animate-enter shrink-0 rounded-[20px] p-4 text-white sm:p-5"
            style={{
              backgroundImage: "var(--brand-gradient)",
              boxShadow: "var(--shadow-elevated)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase"
                style={{ color: "var(--palette-blue-50)" }}
              >
                <span
                  aria-hidden="true"
                  className="live-dot h-2 w-2 rounded-full bg-white"
                />
                <span className="sm:hidden">
                  {queue.now_printing?.status === "paused"
                    ? "Printing Paused"
                    : "Now Printing on Kiosk"}
                </span>
                <span className="hidden sm:inline">
                  {queue.now_printing?.status === "paused"
                    ? "Printing Paused on Kiosk Printer"
                    : "Now Printing on Kiosk Printer"}
                </span>
              </span>

              {queue.now_printing && ownedQueueIds.has(queue.now_printing.queue_id) && (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  YOURS
                </span>
              )}
            </div>

            {queue.now_printing ? (
              <div className="mt-2.5 sm:mt-3">
                {/* Mobile Compact Single-Line Hero */}
                <div className="font-mono-tabular text-2xl font-bold tracking-tight sm:hidden">
                  {queue.now_printing.queue_id} • {queue.now_printing.dispensed_sheets} /{" "}
                  {queue.now_printing.expected_sheets} Sheets
                </div>

                {/* Desktop Split Hero */}
                <div className="hidden items-baseline justify-between gap-4 sm:flex">
                  <div className="font-mono-tabular text-[40px] leading-none font-bold tracking-tight text-white">
                    {queue.now_printing.queue_id}
                  </div>
                  <div
                    className="font-mono-tabular text-lg font-semibold"
                    style={{ color: "var(--palette-blue-50)" }}
                  >
                    Sheet {queue.now_printing.dispensed_sheets} of{" "}
                    {queue.now_printing.expected_sheets} Dispensed ({pct}%)
                  </div>
                </div>

                {/* Progress Bar (#014A77 track + #7CC4EE fill) */}
                <div
                  className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--palette-blue-950)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: "var(--border-sky)",
                      transitionProperty: "width",
                      transitionDuration: "220ms",
                      transitionTimingFunction: "ease-out",
                    }}
                  />
                </div>
              </div>
            ) : (
              <div
                className="mt-3 py-2 text-sm font-medium"
                style={{ color: "var(--palette-blue-50)" }}
              >
                Printer is currently idle and ready for the next paid job.
              </div>
            )}
          </section>

          {/* MOBILE-ONLY Compact Emerald Ready-for-Pick-Up Chip Banner ABOVE Up Next (MOB-05 Frame 223) */}
          <section
            className="rounded-[18px] border p-4 lg:hidden"
            style={{
              backgroundColor: "var(--status-ready-bg)",
              borderColor: "var(--palette-emerald-600)",
            }}
          >
            <div
              className="text-xs font-bold tracking-wider uppercase"
              style={{ color: "var(--status-ready-text)" }}
            >
              Ready for Pick-Up in Chute
            </div>

            {queue.ready_for_pickup.length === 0 ? (
              <p className="mt-2 text-xs" style={{ color: "var(--status-ready-text)" }}>
                No printed bundles waiting in the output chute.
              </p>
            ) : (
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {queue.ready_for_pickup.map((item) => {
                  const isYours = ownedQueueIds.has(item.queue_id);
                  return (
                    <div
                      key={item.queue_id}
                      className="font-mono-tabular flex h-9 items-center justify-center rounded-[10px] border px-2 text-xs font-bold whitespace-nowrap"
                      style={{
                        backgroundColor: isYours
                          ? "var(--palette-emerald-600)"
                          : "var(--bg-surface)",
                        borderColor: isYours
                          ? "var(--palette-emerald-600)"
                          : "var(--status-ready-border)",
                        color: isYours ? "#ffffff" : "var(--palette-emerald-600)",
                      }}
                    >
                      <span className="truncate">
                        {item.queue_id}
                        {isYours ? " • Yours" : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Up Next — Shared Paid FIFO Queue Card (PC-05 Frame 159 & MOB-05 Frame 224) */}
          <section
            className="animate-enter flex-1 rounded-[20px] border p-4 sm:p-5 lg:min-h-0 lg:overflow-y-auto"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2
                className="text-sm font-bold sm:text-base"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="sm:hidden">Up Next (Paid FIFO)</span>
                <span className="hidden sm:inline">
                  Up Next — Shared Paid FIFO Queue (Online + Walk-In)
                </span>
              </h2>
              <span
                className="font-mono-tabular text-xs font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                {queue.queued.length} waiting
              </span>
            </div>

            {queue.queued.length === 0 ? (
              <div
                className="rounded-[14px] border px-4 py-8 text-center text-xs"
                style={{
                  backgroundColor: "var(--palette-slate-50)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                No jobs waiting in queue. Paid print jobs start immediately.
              </div>
            ) : (
              <div className="space-y-3">
                {queue.queued.map((item) => {
                  const isYours = ownedQueueIds.has(item.queue_id);
                  return (
                    <div
                      key={item.queue_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border px-4 py-3.5"
                      style={{
                        backgroundColor: isYours
                          ? "var(--bg-highlight)"
                          : "var(--palette-slate-50)",
                        borderColor: isYours ? "var(--action-primary)" : "var(--border-subtle)",
                      }}
                    >
                      <div
                        className="font-mono-tabular flex items-center gap-3 text-sm font-bold sm:text-[16px]"
                        style={{
                          color: isYours ? "var(--text-brand)" : "var(--text-primary)",
                        }}
                      >
                        <span>#{item.position}</span>
                        <span>{item.queue_id}</span>
                        <span className="opacity-50">•</span>
                        <span>{item.expected_sheets} A4 Sheets</span>
                      </div>

                      {isYours ? (
                        <span
                          className="text-[11px] font-bold tracking-wide uppercase"
                          style={{ color: "var(--text-brand)" }}
                        >
                          <span className="sm:hidden">YOURS</span>
                          <span className="hidden sm:inline">
                            YOUR JOB (HIGHLIGHTED IN YOUR BROWSER ONLY)
                          </span>
                        </span>
                      ) : (
                        <span
                          className="text-xs font-semibold"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          Queued • Paid
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Desktop Right Column: Ready for Pick-Up in Storage Chute (PC-05 Frame 162) */}
        <aside className="hidden min-h-0 lg:col-span-4 lg:block">
          <div
            className="animate-enter flex h-full flex-col rounded-[20px] border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <h2
              className="text-[17px] font-bold tracking-tight"
              style={{ color: "var(--palette-emerald-600)" }}
            >
              Ready for Pick-Up in Storage Chute
            </h2>
            <p
              className="body-pretty mt-1.5 text-xs leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Finished bundles wait in the physical kiosk chute. Online e-wallet jobs include a
              printed Queue ID cover sheet on top.
            </p>

            {queue.ready_for_pickup.length === 0 ? (
              <div
                className="mt-5 rounded-[14px] border px-4 py-10 text-center text-xs"
                style={{
                  backgroundColor: "var(--palette-slate-50)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                No printed bundles waiting in the output chute right now.
              </div>
            ) : (
              <div className="mt-4 min-h-0 flex-1 space-y-2.5 overflow-y-auto">
                {queue.ready_for_pickup.map((item) => {
                  const isYours = ownedQueueIds.has(item.queue_id);
                  return (
                    <div
                      key={item.queue_id}
                      className="flex h-[64px] items-center justify-between gap-3 rounded-[14px] border px-4"
                      style={{
                        backgroundColor: "var(--status-ready-bg)",
                        borderColor: "var(--palette-emerald-600)",
                      }}
                    >
                      <span
                        className="font-mono-tabular text-[22px] font-bold tracking-tight"
                        style={{ color: "var(--status-ready-text)" }}
                      >
                        {item.queue_id}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-xs font-bold"
                        style={{ color: "var(--status-ready-text)" }}
                      >
                        <Check size={14} weight="bold" aria-hidden="true" />
                        <span>
                          Ready in Chute • {isYours ? "YOURS" : formatMinutesAgo(item.completed_at)}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
