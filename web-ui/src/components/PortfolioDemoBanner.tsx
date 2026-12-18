import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowClockwise,
  Desktop,
  FastForward,
  Sparkle,
  UserGear,
  User,
  X,
} from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { IS_CLOUD_DEMO } from "../lib/apiClient";
import { demoBackend } from "../lib/demoBackend";

export function PortfolioDemoBanner() {
  const { login, refreshAll } = useAuth();
  const navigate = useNavigate();
  const [hidden, setHidden] = useState(false);

  if (!IS_CLOUD_DEMO || hidden) return null;

  return (
    <div
      className="border-b px-3 py-1 text-[11px]"
      style={{
        backgroundColor: "var(--bg-highlight)",
        borderColor: "var(--border-sky)",
        color: "var(--text-primary)",
      }}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-1.5 sm:px-5 lg:px-9">
        <div className="flex items-center gap-2 font-semibold" style={{ color: "var(--text-brand)" }}>
          <Sparkle size={15} weight="fill" />
          <span>Cloud Portfolio Demo Mode</span>
          <span className="hidden font-normal sm:inline" style={{ color: "var(--text-secondary)" }}>
            (Simulated in-browser Pi server — no hardware needed)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={async () => {
              await login("juan@student.edu.ph", "printonomi123");
              navigate("/studio");
            }}
            className="tactile-press inline-flex items-center gap-1 rounded-full border bg-white px-2.5 py-1 font-semibold"
            style={{ borderColor: "var(--border-sky)", color: "var(--text-primary)" }}
          >
            <User size={13} weight="bold" />
            Student Demo
          </button>

          <button
            type="button"
            onClick={async () => {
              await login("admin@printonomi.local", "admin1234");
              navigate("/live-queue");
            }}
            className="tactile-press inline-flex items-center gap-1 rounded-full border bg-white px-2.5 py-1 font-semibold"
            style={{ borderColor: "var(--border-sky)", color: "var(--text-primary)" }}
          >
            <UserGear size={13} weight="bold" />
            Operator Demo
          </button>

          <button
            type="button"
            onClick={() => navigate("/kiosk-preview")}
            className="tactile-press inline-flex items-center gap-1 rounded-full border bg-white px-2.5 py-1 font-semibold"
            style={{ borderColor: "var(--border-sky)", color: "var(--text-brand)" }}
          >
            <Desktop size={13} weight="bold" />
            Try Kiosk POS
          </button>

          <button
            type="button"
            onClick={async () => {
              await demoBackend.advancePrintSheet(2);
              await refreshAll();
            }}
            className="tactile-press inline-flex items-center gap-1 rounded-full border bg-white px-2.5 py-1 font-semibold"
            style={{ borderColor: "var(--border-sky)", color: "var(--palette-emerald-600)" }}
          >
            <FastForward size={13} weight="bold" />
            Print +2 Sheets
          </button>

          <button
            type="button"
            onClick={async () => {
              demoBackend.resetAll();
              await refreshAll();
            }}
            className="tactile-press inline-flex items-center gap-1 rounded-full border bg-white px-2.5 py-1 font-semibold"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
          >
            <ArrowClockwise size={13} weight="bold" />
            Reset
          </button>

          <button
            type="button"
            aria-label="Hide demo bar"
            onClick={() => setHidden(true)}
            className="ml-1 rounded-full p-1 hover:bg-white/70"
            style={{ color: "var(--text-secondary)" }}
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
