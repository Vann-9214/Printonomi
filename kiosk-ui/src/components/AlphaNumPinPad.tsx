import { useEffect, useState } from "react";
import { Backspace, Check, LockSimple, ShieldWarning, X } from "@phosphor-icons/react";
import { PIN_ALPHABET } from "@shared/contracts/types";

interface AlphaNumPinPadProps {
  title: string;
  subtitle: string;
  lockoutSeconds: number;
  error: string | null;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (pin: string) => void;
}

const KEYS = PIN_ALPHABET.split("");

export function AlphaNumPinPad({
  title,
  subtitle,
  lockoutSeconds,
  error,
  submitting,
  onCancel,
  onSubmit,
}: AlphaNumPinPadProps) {
  const [pin, setPin] = useState("");
  const [remainingLock, setRemainingLock] = useState(lockoutSeconds);

  useEffect(() => {
    setRemainingLock(lockoutSeconds);
  }, [lockoutSeconds]);

  useEffect(() => {
    if (remainingLock <= 0) return;
    const id = window.setInterval(() => {
      setRemainingLock((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [remainingLock]);

  const isLocked = remainingLock > 0;

  return (
    <div className="surface-card animate-enter grid h-full min-h-0 grid-cols-12 gap-5 p-5">
      {/* Left: Masked 6-Slot Display + Lockout / Privacy Notice */}
      <div className="col-span-5 flex flex-col justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            {title}
          </h2>
          <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
            {subtitle}
          </p>

          {/* 6 Masked Slots */}
          <div className="mt-5 grid grid-cols-6 gap-2.5">
            {Array.from({ length: 6 }).map((_, idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className="font-mono-tabular flex h-16 items-center justify-center rounded-[14px] border-2 text-3xl font-bold"
                  style={{
                    backgroundColor: error
                      ? "var(--status-error-bg)"
                      : filled
                        ? "var(--bg-highlight)"
                        : "var(--bg-well)",
                    borderColor: error
                      ? "var(--status-error-dot)"
                      : filled
                        ? "var(--action-primary)"
                        : "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {filled ? "•" : "_"}
                </div>
              );
            })}
          </div>

          <div
            className="mt-4 rounded-[12px] border px-3.5 py-2.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--bg-well)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            Characters mask immediately for privacy. Public Queue IDs (e.g.{" "}
            <strong className="font-mono-tabular">Q-104</strong>) are rejected — use your private 6-char
            PIN.
          </div>

          {isLocked ? (
            <div
              className="mt-4 flex items-center gap-3 rounded-[14px] border p-4"
              style={{
                backgroundColor: "var(--status-error-bg)",
                borderColor: "var(--status-error-border)",
                color: "var(--status-error-text)",
              }}
            >
              <LockSimple size={28} weight="fill" className="shrink-0" />
              <div>
                <div className="text-sm font-bold">Keypad Locked (5 Failed Attempts)</div>
                <div className="font-mono-tabular text-xs font-semibold">
                  Try again in {remainingLock}s
                </div>
              </div>
            </div>
          ) : (
            error && (
              <div
                className="mt-4 flex items-start gap-2.5 rounded-[14px] border p-3.5 text-xs font-bold"
                style={{
                  backgroundColor: "var(--status-error-bg)",
                  borderColor: "var(--status-error-border)",
                  color: "var(--status-error-text)",
                }}
              >
                <ShieldWarning size={20} weight="fill" className="shrink-0" />
                <span>{error}</span>
              </div>
            )
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="tactile-press flex min-h-[60px] items-center justify-center gap-2 rounded-[14px] border bg-white text-base font-bold"
            style={{ borderColor: "var(--border-strong)", color: "var(--text-primary)" }}
          >
            <X size={20} weight="bold" />
            Cancel
          </button>
          <button
            type="button"
            disabled={isLocked || submitting || pin.length !== 6}
            onClick={() => onSubmit(pin)}
            className="tactile-press flex min-h-[60px] items-center justify-center gap-2 rounded-[14px] text-base font-bold text-white disabled:opacity-40"
            style={{
              backgroundColor: "var(--action-primary)",
              boxShadow: "var(--shadow-soft-button)",
            }}
          >
            <Check size={20} weight="bold" />
            {submitting ? "Checking..." : "Verify PIN"}
          </button>
        </div>
      </div>

      {/* Right: 31 Unambiguous Alphanumeric Tactile Keys (>= 56x56px) */}
      <div className="col-span-7 flex flex-col justify-center">
        <div className="grid grid-cols-7 gap-2.5">
          {KEYS.map((ch) => (
            <button
              key={ch}
              type="button"
              disabled={isLocked}
              onClick={() => setPin((p) => (p.length < 6 ? p + ch : p))}
              className="tactile-press font-mono-tabular flex items-center justify-center rounded-[12px] border bg-white text-xl font-bold disabled:opacity-40"
              style={{
                minHeight: "var(--kiosk-key-min-h)",
                borderColor: "var(--border-subtle)",
                boxShadow: "var(--shadow-card)",
                color: "var(--text-primary)",
              }}
            >
              {ch}
            </button>
          ))}
          <button
            type="button"
            disabled={isLocked}
            onClick={() => setPin("")}
            className="tactile-press col-span-2 flex items-center justify-center rounded-[12px] border text-sm font-bold disabled:opacity-40"
            style={{
              minHeight: "var(--kiosk-key-min-h)",
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            Clear All
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => setPin((p) => p.slice(0, -1))}
            className="tactile-press col-span-2 flex items-center justify-center gap-1.5 rounded-[12px] border text-sm font-bold disabled:opacity-40"
            style={{
              minHeight: "var(--kiosk-key-min-h)",
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <Backspace size={20} weight="bold" />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
