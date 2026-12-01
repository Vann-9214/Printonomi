import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ClockCounterClockwise,
  Key,
  MagnifyingGlass,
  PlusCircle,
  SignIn,
} from "@phosphor-icons/react";
import type { OwnedJobRecord } from "@shared/contracts/types";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import { JobInventoryCard } from "../components/JobInventoryCard";

export function MyJobsPage() {
  const { user, localTickets, publicQueue, setMyActiveCount, refreshAll } = useAuth();
  const navigate = useNavigate();

  const [activeJobs, setActiveJobs] = useState<OwnedJobRecord[]>([]);
  const [historyJobs, setHistoryJobs] = useState<OwnedJobRecord[]>([]);
  const [guestJobs, setGuestJobs] = useState<OwnedJobRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [pinInput, setPinInput] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupJob, setLookupJob] = useState<OwnedJobRecord | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-28 sm:px-6 lg:pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            My Jobs
          </h1>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {user
              ? `Private inventory & receipt history for ${user.display_name}`
              : "Guest session — active tickets in this browser tab only (no permanent history stored)"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/studio")}
          className="tactile-press inline-flex min-h-[42px] items-center gap-2 rounded-[10px] px-4 text-xs font-bold text-white"
          style={{
            backgroundColor: "var(--action-primary)",
            boxShadow: "var(--shadow-soft-button)",
          }}
        >
          <PlusCircle size={17} weight="bold" />
          New Print Job
        </button>
      </div>

      {actionError && (
        <div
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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Owned Inventory & History */}
        <div className="space-y-6 lg:col-span-8">
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
              Current Active Jobs
            </h2>

            {loading ? (
              <div className="surface-card p-6 text-sm" style={{ color: "var(--text-secondary)" }}>
                Loading your print jobs...
              </div>
            ) : (user ? activeJobs : guestJobs).length === 0 ? (
              <div className="surface-card p-7 text-center">
                <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                  No active jobs right now
                </p>
                <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                  Upload a PDF in Print Studio or track an existing ticket using its 6-character Job PIN.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {(user ? activeJobs : guestJobs).map((job) => (
                  <JobInventoryCard key={job.job_id} job={job} onAction={handleAction} />
                ))}
              </div>
            )}
          </section>

          {/* Account Print History (Signed-in only) */}
          {user ? (
            <section className="space-y-3">
              <h2 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
                <ClockCounterClockwise size={16} weight="bold" />
                Print History (Receipt Metadata Only)
              </h2>
              {historyJobs.length === 0 ? (
                <div className="surface-well px-4 py-5 text-xs" style={{ color: "var(--text-secondary)" }}>
                  Completed, cancelled, or expired print receipts will appear here after PDF auto-purge.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {historyJobs.map((job) => (
                    <JobInventoryCard key={job.job_id} job={job} isHistory />
                  ))}
                </div>
              )}
            </section>
          ) : (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border p-4"
              style={{
                backgroundColor: "var(--bg-highlight)",
                borderColor: "var(--border-sky)",
              }}
            >
              <div>
                <div className="text-sm font-bold" style={{ color: "var(--text-brand)" }}>
                  Want saved receipt history across visits?
                </div>
                <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                  Create a local offline Printonomi account to track past jobs while keeping PDFs auto-purged.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate("/")}
                className="tactile-press inline-flex min-h-[42px] items-center gap-1.5 rounded-[10px] bg-white px-4 text-xs font-bold"
                style={{
                  border: "1px solid var(--action-primary)",
                  color: "var(--action-primary)",
                }}
              >
                <SignIn size={15} weight="bold" />
                Sign In / Register
              </button>
            </div>
          )}
        </div>

        {/* Right Sidebar: 6-Char Job PIN Lookup */}
        <div className="lg:col-span-4">
          <div className="surface-card sticky top-20 p-5">
            <div className="flex items-center gap-2">
              <Key size={18} weight="duotone" style={{ color: "var(--action-primary)" }} />
              <h2 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                Track by 6-Char Job PIN
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Look up any walk-in or guest job with its private 6-character PIN. Public Queue IDs (like{" "}
              <code className="font-mono-tabular">Q-104</code>) are rejected for privacy.
            </p>

            <form onSubmit={handlePinLookup} className="mt-4 space-y-2.5">
              <input
                type="text"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.toUpperCase())}
                maxLength={10}
                placeholder="e.g. 7K3M9P"
                className="font-mono-tabular w-full rounded-[10px] border bg-white px-3.5 py-2.5 text-sm font-bold tracking-[0.15em] uppercase outline-none focus:ring-2"
                style={{ borderColor: "var(--border-strong)", color: "var(--text-primary)" }}
              />
              <button
                type="submit"
                className="tactile-press flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] px-4 text-xs font-bold text-white"
                style={{ backgroundColor: "var(--action-primary)" }}
              >
                <MagnifyingGlass size={16} weight="bold" />
                Find Job Ticket
              </button>
            </form>

            {lookupError && (
              <div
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
              <div className="mt-4">
                <JobInventoryCard job={lookupJob} onAction={handleAction} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
