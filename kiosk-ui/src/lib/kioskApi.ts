import type {
  ActiveCoinSession,
  HealthStatus,
  LiveWsMessage,
  PublicQueueSnapshot,
  SystemSettings,
} from "@shared/contracts/types";

export interface KioskError extends Error {
  code?: string;
  lockoutSeconds?: number;
}

async function kioskFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  if (!res.ok) {
    const err: KioskError = new Error(`Request failed (${res.status})`);
    try {
      const data = await res.json();
      if (data?.detail?.message) err.message = data.detail.message;
      if (data?.detail?.code) err.code = data.detail.code;
      if (typeof data?.detail?.lockout_seconds === "number") {
        err.lockoutSeconds = data.detail.lockout_seconds;
      }
    } catch {
      // ignore
    }
    throw err;
  }
  return (await res.json()) as T;
}

export const kioskApi = {
  getHealth: () => kioskFetch<HealthStatus>("/api/health"),
  getConfig: () => kioskFetch<SystemSettings>("/api/config"),
  getPublicQueue: () => kioskFetch<PublicQueueSnapshot>("/api/queue/public"),

  verifyPin: (job_pin: string, mode: "pay" | "manage" = "pay") =>
    kioskFetch<{
      mode: "pay" | "manage";
      session?: ActiveCoinSession;
      job?: {
        job_id: string;
        queue_id: string;
        status: string;
        total_price: number;
        expected_sheets: number;
        dispensed_sheets: number;
      };
    }>("/api/kiosk/verify-pin", {
      method: "POST",
      body: JSON.stringify({ job_pin, mode }),
    }),

  coinSessionAction: (action: "cancel" | "apply-excess-credit" | "log-excess-refund", target_job_pin?: string) =>
    kioskFetch<{ ok: boolean; session?: ActiveCoinSession | null }>(`/api/kiosk/coin-session/${action}`, {
      method: "POST",
      body: JSON.stringify(target_job_pin ? { target_job_pin } : {}),
    }),

  cancelJobByPin: (job_pin: string) =>
    kioskFetch(`/api/jobs/${encodeURIComponent(job_pin)}/action`, {
      method: "POST",
      body: JSON.stringify({ action: "cancel" }),
    }),

  simulate: (payload: Record<string, unknown>) =>
    kioskFetch<Record<string, unknown>>("/api/dev/simulate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  subscribeLive(onMessage: (msg: LiveWsMessage) => void): () => void {
    let ws: WebSocket | null = null;
    let closed = false;
    let timer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(`${proto}//${window.location.host}/ws/live`);
      ws.onmessage = (ev) => {
        try {
          onMessage(JSON.parse(ev.data) as LiveWsMessage);
        } catch {
          // ignore
        }
      };
      ws.onclose = () => {
        if (!closed) timer = window.setTimeout(connect, 2000);
      };
    };

    connect();
    return () => {
      closed = true;
      if (timer) window.clearTimeout(timer);
      ws?.close();
    };
  },
};
