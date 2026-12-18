import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ShieldCheck } from "@phosphor-icons/react";
import type { OwnedJobRecord } from "@shared/contracts/types";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import { formatPhp } from "../lib/pageRange";
import { JobInventoryCard } from "../components/JobInventoryCard";

function formatShortDate(iso: string | null): string {
  if (!iso) return "Recent";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recent";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatHistorySpecs(job: OwnedJobRecord): string {
  const parts: string[] = [];
  if (job.color_pages_count > 0) parts.push(`${job.color_pages_count} Color`);
  if (job.bw_pages_count > 0) parts.push(`${job.bw_pages_count} B&W`);
  const summary = parts.length > 0 ? `${parts.join(" + ")} A4` : `${job.expected_sheets} A4`;
  return `${summary} • ${job.copies} cop${job.copies === 1 ? "y" : "ies"}`;
}

export function MyJobsPage() {
  const { user, localTickets, publicQueue, setMyActiveCount, refreshAll } = useAuth();
  const navigate = useNavigate();

  const [subTab, setSubTab] = useState<"active" | "history">("active");
  const [activeJobs, setActiveJobs] = useState<OwnedJobRecord[]>([]);
  const [historyJobs, setHistoryJobs] = useState<OwnedJobRecord[]>([]);
  const [guestJobs, setGuestJobs] = useState<OwnedJobRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [pinInput, setPinInput] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupJob, setLookupJob] = useState<OwnedJobRecord | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isGuest = !user;

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      if (user) {
        const res = await apiClient.getMyJobs();
        setActiveJobs(res.active_jobs);
        setHistoryJobs(res.history_jobs);
        setMyActiveCount(res.active_jobs.length);
      } else {
        const fetched = await Promise.all(
          localTickets.map((t) => apiClient.getJobByPin(t.job_pin).catch(() => null)),
        );
        setGuestJobs(fetched.filter((item): item is OwnedJobRecord => item !== null));
      }
    } finally {
      setLoading(false);
    }
  }, [user, localTickets, setMyActiveCount]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs, publicQueue]);

  const handleAction = async (
    pin: string,
    action: "cancel" | "mark_received" | "report_defect",
    note?: string,
  ) => {
    setActionError(null);
    try {
      const updated = await apiClient.performJobAction(pin, action, note);
      if (lookupJob && lookupJob.job_pin === pin) {
        setLookupJob(updated);
      }
      await loadJobs();
      await refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action failed.");
    }
  };

  const handlePinLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupJob(null);
    if (!pinInput.trim()) return;
    try {
      const found = await apiClient.getJobByPin(pinInput.trim());
      setLookupJob(found);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Job lookup failed.");
    }
  };

  const shortName = user
    ? `${user.display_name.split(" ")[0]}${
        user.display_name.split(" ")[1] ? ` ${user.display_name.split(" ")[1][0]}.` : ""
      }`
    : "Guest";

  const currentList = user ? activeJobs : guestJobs;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-4 pb-24 sm:px-8 lg:flex lg:h-full lg:flex-col lg:px-12 lg:py-4">
      {actionError && (
        <div
          role="alert"
          className="mb-4 rounded-[12px] border px-4 py-3 text-xs font-semibold"
          style={{
            backgroundColor: "var(--status-error-bg)",
            borderColor: "var(--status-error-border)",
            color: "var(--status-error-text)",
          }}
        >
          {actionError}
        </div>
      )}

      {/* Mobile Guest PIN Lookup Top Bar (MOB-G4 Frame 480) */}
      {isGuest && (
        <form
          onSubmit={handlePinLookup}
          className="mb-4 flex items-center gap-2 rounded-[14px] border p-2 lg:hidden"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-strong)",
          }}
        >
          <input
            type="text"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.toUpperCase())}
            maxLength={10}
            placeholder="Track Guest Job by 6-Char PIN"
            className="font-mono-tabular h-10 flex-1 rounded-[8px] px-3 text-xs font-bold tracking-wider uppercase outline-none"
            style={{ color: "var(--text-primary)" }}
          />
          <button
            type="submit"
            className="tactile-press focus-ring inline-flex h-10 shrink-0 items-center gap-1 rounded-[8px] px-3 text-xs font-bold"
            style={{ color: "var(--action-primary)" }}
          >
            Lookup
            <ArrowRight size={13} weight="bold" aria-hidden="true" />
          </button>
        </form>
      )}

      {/* Mobile Signed-In Segmented Switch (MOB-04 Frame 472) */}
      {!isGuest && (
        <div
          className="mb-4 grid h-12 grid-cols-2 gap-1 rounded-[12px] p-1 lg:hidden"
          style={{ backgroundColor: "var(--palette-slate-track)" }}
        >
          <button
            type="button"
            onClick={() => setSubTab("active")}
            className="tab-pill-transition focus-ring flex items-center justify-center rounded-[8px] text-xs font-bold"
            style={{
              backgroundColor: subTab === "active" ? "var(--bg-surface)" : "transparent",
              color: "var(--text-primary)",
              boxShadow: subTab === "active" ? "var(--shadow-pill)" : "none",
            }}
          >
            Current Owned ({activeJobs.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("history")}
            className="tab-pill-transition focus-ring flex items-center justify-center rounded-[8px] text-xs font-bold"
            style={{
              backgroundColor: subTab === "history" ? "var(--bg-surface)" : "transparent",
              color: "var(--text-primary)",
              boxShadow: subTab === "history" ? "var(--shadow-pill)" : "none",
            }}
          >
            Print History ({historyJobs.length})
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
        {/* Left Main Area (PC-04 Frame 410: ~74% width -> 9 cols) */}
        <div className="space-y-4 lg:col-span-9 lg:flex lg:min-h-0 lg:flex-col lg:space-y-0 lg:gap-3.5 lg:overflow-y-auto lg:pr-1">
          {/* Desktop Title & Segmented Tabs Row (PC-04 / PC-04B / PC-G4 Frame 411) */}
          <div className="hidden flex-wrap items-center justify-between gap-4 lg:flex">
            <div>
              <h1
                className="heading-balance text-[22px] font-bold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                {isGuest
                  ? "Track Guest Job by 6-Char PIN"
                  : "My Jobs — Personal Inventory & Receipts"}
              </h1>
              <p className="mt-0.5 text-[13px]" style={{ color: "var(--text-secondary)" }}>
                {isGuest
                  ? "Guest Mode — no account history is stored. Look up an active job using its secret 6-character PIN."
                  : subTab === "active"
                    ? `Private to ${shortName} — watch your live 2-minute coin timer, queue progress, or cancel before printing starts.`
                    : `Private to ${shortName} — all completed print receipts (metadata only, PDFs purged).`}
              </p>
            </div>

            {!isGuest && (
              <div
                className="inline-flex h-[36px] items-center gap-1 rounded-[10px] p-1"
                style={{ backgroundColor: "var(--palette-slate-track)" }}
              >
                <button
                  type="button"
                  onClick={() => setSubTab("active")}
                  className="tab-pill-transition focus-ring rounded-[7px] px-3.5 py-1 text-xs font-bold whitespace-nowrap"
                  style={{
                    backgroundColor: subTab === "active" ? "var(--bg-surface)" : "transparent",
                    color: "var(--text-primary)",
                    boxShadow: subTab === "active" ? "var(--shadow-pill)" : "none",
                  }}
                >
                  Current Owned Jobs ({activeJobs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab("history")}
                  className="tab-pill-transition focus-ring rounded-[7px] px-3.5 py-1 text-xs font-bold whitespace-nowrap"
                  style={{
                    backgroundColor: subTab === "history" ? "var(--bg-surface)" : "transparent",
                    color: "var(--text-primary)",
                    boxShadow: subTab === "history" ? "var(--shadow-pill)" : "none",
                  }}
                >
                  Print History ({historyJobs.length})
                </button>
              </div>
            )}
          </div>

          {/* Mobile PIN Lookup Result if Guest looked one up */}
          {lookupError && (
            <div
              role="alert"
              className="rounded-[12px] border px-4 py-2.5 text-xs font-semibold lg:hidden"
              style={{
                backgroundColor: "var(--status-error-bg)",
                borderColor: "var(--status-error-border)",
                color: "var(--status-error-text)",
              }}
            >
              {lookupError}
            </div>
          )}
          {lookupJob && (
            <div className="lg:hidden">
              <JobInventoryCard job={lookupJob} onAction={handleAction} />
            </div>
          )}

          {/* ==============================================================
              SUB-VIEW 1: CURRENT OWNED JOBS (PC-04 / PC-G4 / MOB-04 / MOB-G4)
             ============================================================== */}
          {(isGuest || subTab === "active") && (
            <div className="space-y-4">
              {loading ? (
                <div
                  className="rounded-[18px] border p-6 text-sm"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Loading your print jobs...
                </div>
              ) : currentList.length === 0 ? (
                <div
                  className="rounded-[18px] border p-8 text-center"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    boxShadow: "var(--shadow-card)",
                  }}
                >
                  <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    No active jobs right now
                  </p>
                  <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                    Upload a PDF in Print Studio or look up a job using its 6-character Job PIN.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate("/studio")}
                    className="tactile-press focus-ring mt-4 inline-flex h-11 items-center gap-1.5 rounded-[10px] px-4 text-xs font-bold text-white"
                    style={{
                      backgroundColor: "var(--action-primary)",
                      boxShadow: "var(--shadow-soft-button)",
                    }}
                  >
                    Open Print Studio
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {currentList.map((job) => (
                    <JobInventoryCard key={job.job_id} job={job} onAction={handleAction} />
                  ))}
                </div>
              )}

              {/* Bottom CTA Bar: Signed-In Print History Bar (PC-04) vs Guest No-History Banner (PC-G4) */}
              {!isGuest ? (
                <div
                  className="hidden items-center justify-between gap-4 rounded-[16px] border px-5 py-4 sm:flex"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-strong)",
                  }}
                >
                  <div>
                    <div className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                      Past Print History ({historyJobs.length} Receipts)
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                      Metadata receipts only — all temporary PDF files are auto-purged after
                      printing (RA 10173).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubTab("history")}
                    className="tactile-press focus-ring inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] px-4 text-xs font-bold text-white"
                    style={{ backgroundColor: "var(--action-primary)" }}
                  >
                    <span>View All History ({historyJobs.length})</span>
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div
                  className="flex flex-col justify-between gap-3 rounded-[16px] border px-5 py-4 sm:flex-row sm:items-center"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-strong)",
                  }}
                >
                  <div>
                    <div className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                      Guest Mode — Zero Print History Saved
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                      Only active jobs looked up via your 6-char PIN appear here. Sign in or create
                      a free account to keep print receipts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/")}
                    className="tactile-press focus-ring inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-4 text-xs font-bold text-white"
                    style={{ backgroundColor: "var(--action-primary)" }}
                  >
                    <span>Sign In / Create Account</span>
                    <ArrowRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ==============================================================
              SUB-VIEW 2: ALL ACCOUNT PRINT HISTORY TABLE (PC-04B)
             ============================================================== */}
          {!isGuest && subTab === "history" && (
            <div
              className="animate-enter rounded-[20px] border p-5 sm:p-6"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
                boxShadow: "var(--shadow-card)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
                    All Account Print History ({historyJobs.length} Receipts)
                  </h2>
                  <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                    Showing all completed print jobs for {shortName} • Original PDF files are never
                    retained.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSubTab("active")}
                  className="tactile-press focus-ring inline-flex h-9 items-center gap-1.5 rounded-[10px] border px-3.5 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--palette-slate-50)",
                    borderColor: "var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                >
                  <ArrowLeft size={14} weight="bold" aria-hidden="true" />
                  Back to Active Jobs
                </button>
              </div>

              {historyJobs.length === 0 ? (
                <div
                  className="mt-5 rounded-[14px] border px-4 py-8 text-center text-xs"
                  style={{
                    backgroundColor: "var(--palette-slate-50)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Completed, cancelled, or expired print receipts will appear here after PDF
                  auto-purge.
                </div>
              ) : (
                <>
                  {/* Desktop 5-Column Receipt Table (PC-04B) */}
                  <div className="mt-5 hidden overflow-x-auto md:block">
                    <table className="w-full border-separate border-spacing-y-2 text-left">
                      <thead>
                        <tr
                          className="text-[11px] font-bold tracking-wider uppercase"
                          style={{
                            backgroundColor: "var(--bg-elevated)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          <th className="rounded-l-[8px] px-3.5 py-2.5">Queue ID</th>
                          <th className="px-3.5 py-2.5">Document &amp; Print Specs</th>
                          <th className="px-3.5 py-2.5">Payment</th>
                          <th className="px-3.5 py-2.5">Total</th>
                          <th className="rounded-r-[8px] px-3.5 py-2.5 text-right">
                            Completed &amp; Privacy
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {historyJobs.map((job) => {
                          const isCoins = job.payment_method === "coins";
                          return (
                            <tr key={job.job_id}>
                              <td
                                className="font-mono-tabular rounded-l-[12px] border-y border-l px-3.5 py-3.5 text-xs font-bold"
                                style={{
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--text-primary)",
                                }}
                              >
                                {job.queue_id}
                              </td>
                              <td
                                className="border-y px-3.5 py-3.5"
                                style={{ borderColor: "var(--border-subtle)" }}
                              >
                                <div
                                  className="text-[13px] font-bold"
                                  style={{ color: "var(--text-primary)" }}
                                >
                                  {job.filename}
                                </div>
                                <div
                                  className="text-xs"
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {formatHistorySpecs(job)}
                                </div>
                              </td>
                              <td
                                className="border-y px-3.5 py-3.5"
                                style={{ borderColor: "var(--border-subtle)" }}
                              >
                                <span
                                  className="inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                                  style={{
                                    backgroundColor: isCoins
                                      ? "var(--status-warn-bg)"
                                      : "var(--bg-highlight)",
                                    borderColor: isCoins
                                      ? "var(--status-warn-border)"
                                      : "var(--palette-blue-100)",
                                    color: isCoins
                                      ? "var(--status-warn-text)"
                                      : "var(--text-brand)",
                                  }}
                                >
                                  {isCoins ? "Coins" : "Online"}
                                </span>
                              </td>
                              <td
                                className="font-mono-tabular border-y px-3.5 py-3.5 text-[13px] font-bold"
                                style={{
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--text-primary)",
                                }}
                              >
                                {formatPhp(job.total_price)}
                              </td>
                              <td
                                className="rounded-r-[12px] border-y border-r px-3.5 py-3.5 text-right"
                                style={{ borderColor: "var(--border-subtle)" }}
                              >
                                <div className="inline-flex items-center gap-2.5">
                                  <span
                                    className="text-xs capitalize"
                                    style={{ color: "var(--text-secondary)" }}
                                  >
                                    {job.status} •{" "}
                                    {formatShortDate(job.completed_at || job.created_at)}
                                  </span>
                                  <span
                                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                                    style={{
                                      backgroundColor: "var(--status-ready-bg)",
                                      borderColor: "var(--status-ready-border)",
                                      color: "var(--status-ready-text)",
                                    }}
                                  >
                                    <ShieldCheck size={12} weight="fill" aria-hidden="true" />
                                    PDF Purged
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Compact Receipt List */}
                  <div className="mt-4 space-y-2.5 md:hidden">
                    {historyJobs.map((job) => {
                      const isCoins = job.payment_method === "coins";
                      return (
                        <div
                          key={job.job_id}
                          className="rounded-[14px] border p-3.5"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="font-mono-tabular text-xs font-bold"
                              style={{ color: "var(--text-brand)" }}
                            >
                              {job.queue_id}
                            </span>
                            <span
                              className="font-mono-tabular text-sm font-bold"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {formatPhp(job.total_price)}
                            </span>
                          </div>
                          <div
                            className="mt-1 truncate text-sm font-bold"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {job.filename}
                          </div>
                          <div className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                            {formatHistorySpecs(job)}
                          </div>
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <span
                              className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold"
                              style={{
                                backgroundColor: isCoins
                                  ? "var(--status-warn-bg)"
                                  : "var(--bg-highlight)",
                                borderColor: isCoins
                                  ? "var(--status-warn-border)"
                                  : "var(--palette-blue-100)",
                                color: isCoins ? "var(--status-warn-text)" : "var(--text-brand)",
                              }}
                            >
                              {isCoins ? "Coins" : "Online"} • {job.status}
                            </span>
                            <span
                              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold"
                              style={{
                                backgroundColor: "var(--status-ready-bg)",
                                borderColor: "var(--status-ready-border)",
                                color: "var(--status-ready-text)",
                              }}
                            >
                              <ShieldCheck size={11} weight="fill" aria-hidden="true" />
                              PDF Purged
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Look Up Job by 6-Char PIN (PC-04 / PC-04B / PC-G4 Frame 432 — exact full height) */}
        <aside className="min-h-0 lg:col-span-3">
          <div
            className="rounded-[20px] border p-5 lg:h-full lg:overflow-y-auto"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <h2
              className="heading-balance text-[17px] font-bold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Look Up Job by 6-Char PIN
            </h2>
            <p
              className="body-pretty mt-1.5 text-xs leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Printed in walk-in Guest Mode on another device? Enter your secret 6-character PIN to
              check timer or cancel before printing.
            </p>

            <form onSubmit={handlePinLookup} className="mt-4 space-y-2.5">
              <label htmlFor="pin-lookup-input" className="sr-only">
                6-Character Job PIN
              </label>
              <input
                id="pin-lookup-input"
                type="text"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.toUpperCase())}
                maxLength={10}
                placeholder="e.g. 7K3M9P"
                className="input-sky font-mono-tabular h-11 w-full rounded-[10px] px-3.5 text-sm font-bold tracking-[0.12em] uppercase placeholder:normal-case placeholder:font-medium placeholder:tracking-normal"
              />
              <button
                type="submit"
                className="tactile-press focus-ring flex h-[46px] w-full items-center justify-center gap-1.5 rounded-[10px] px-4 text-sm font-bold text-white"
                style={{
                  backgroundColor: "var(--action-primary)",
                  boxShadow: "var(--shadow-soft-button)",
                }}
              >
                <span>Track via Job PIN</span>
                <ArrowRight size={15} weight="bold" aria-hidden="true" />
              </button>
            </form>

            {lookupError && (
              <div
                role="alert"
                className="mt-3 rounded-[10px] border px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--status-error-bg)",
                  borderColor: "var(--status-error-border)",
                  color: "var(--status-error-text)",
                }}
              >
                {lookupError}
              </div>
            )}

            {lookupJob && (
              <div className="mt-4 hidden lg:block">
                <JobInventoryCard job={lookupJob} onAction={handleAction} />
              </div>
            )}

            {/* Amber Guest Mode Note (PC-04 Frame 435) */}
            <div
              className="mt-5 rounded-[14px] border p-4"
              style={{
                backgroundColor: "var(--status-warn-bg)",
                borderColor: "var(--status-warn-border)",
              }}
            >
              <div className="text-xs font-bold" style={{ color: "var(--status-warn-text)" }}>
                Guest Mode Note
              </div>
              <p
                className="body-pretty mt-1 text-xs leading-relaxed"
                style={{ color: "var(--text-primary)" }}
              >
                Guest sessions never store past history on the server — only active PIN lookups
                appear here.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
