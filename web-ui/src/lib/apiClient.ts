/**
 * Unified Printonomi API & Live WebSocket client.
 * - Pi / Local Production Mode (default): communicates directly with FastAPI (`/api/*` & `/ws/live`).
 * - Cloud Portfolio Demo Mode (`VITE_DEMO_MODE=true`): runs 100% client-side via demoBackend.
 */

import type {
  AuthSessionState,
  HealthStatus,
  LiveWsMessage,
  MachineStatus,
  MyJobsResponse,
  OperatorOverview,
  OwnedJobRecord,
  PublicQueueSnapshot,
  StagePreviewRequest,
  SystemSettings,
  User,
  ValidatePdfResponse,
} from "@shared/contracts/types";
import { demoBackend } from "./demoBackend";

export const IS_CLOUD_DEMO = import.meta.env.VITE_DEMO_MODE === "true";

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") message = data.detail;
      else if (data?.detail?.message) message = data.detail.message;
    } catch {
      // ignore json error
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export const apiClient = {
  isCloudDemo: IS_CLOUD_DEMO,

  async getMe(): Promise<AuthSessionState> {
    if (IS_CLOUD_DEMO) return demoBackend.getMe();
    return apiFetch<AuthSessionState>("/api/auth/me");
  },

  async login(email: string, password: string): Promise<{ user: User }> {
    if (IS_CLOUD_DEMO) return demoBackend.login(email, password);
    return apiFetch<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  async register(display_name: string, email: string, password: string): Promise<{ user: User }> {
    if (IS_CLOUD_DEMO) return demoBackend.register(display_name, email, password);
    return apiFetch<{ user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ display_name, email, password }),
    });
  },

  async logout(): Promise<void> {
    if (IS_CLOUD_DEMO) return demoBackend.logout();
    await apiFetch<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
  },

  async getConfig(): Promise<SystemSettings> {
    if (IS_CLOUD_DEMO) return demoBackend.getConfig();
    return apiFetch<SystemSettings>("/api/config");
  },

  async updateConfig(updates: Partial<SystemSettings>): Promise<SystemSettings> {
    if (IS_CLOUD_DEMO) return demoBackend.updateConfig(updates);
    return apiFetch<SystemSettings>("/api/config", {
      method: "PUT",
      body: JSON.stringify(updates),
    });
  },

  async getHealth(): Promise<HealthStatus> {
    if (IS_CLOUD_DEMO) return demoBackend.getHealth();
    return apiFetch<HealthStatus>("/api/health");
  },

  async getPublicQueue(): Promise<PublicQueueSnapshot> {
    if (IS_CLOUD_DEMO) return demoBackend.getPublicQueue();
    return apiFetch<PublicQueueSnapshot>("/api/queue/public");
  },

  async validatePdfServer(file: File): Promise<ValidatePdfResponse> {
    if (IS_CLOUD_DEMO) {
      return { valid: true, filename: file.name, size_bytes: file.size, total_pages: 1 };
    }
    const form = new FormData();
    form.append("file", file);
    return apiFetch<ValidatePdfResponse>("/api/jobs/validate-pdf", {
      method: "POST",
      body: form,
    });
  },

  async stagePreview(body: StagePreviewRequest): Promise<OwnedJobRecord> {
    if (IS_CLOUD_DEMO) return demoBackend.stagePreview(body);
    return apiFetch<OwnedJobRecord>("/api/jobs/stage-preview", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  async dispatchPrintPdf(
    jobId: string,
    file: File,
  ): Promise<{ dispatched: boolean; backend: string; cups_request_id?: string; message?: string }> {
    if (IS_CLOUD_DEMO) {
      return { dispatched: true, backend: "cloud-demo" };
    }
    const form = new FormData();
    form.append("file", file);
    return apiFetch(`/api/jobs/${encodeURIComponent(jobId)}/dispatch-print`, {
      method: "POST",
      body: form,
    });
  },

  async startCoinWindow(jobPin: string): Promise<{ coin_window_expires_at: string; seconds_left: number }> {
    if (IS_CLOUD_DEMO) return demoBackend.startCoinWindow(jobPin);
    return apiFetch(`/api/jobs/${encodeURIComponent(jobPin)}/start-coin-window`, {
      method: "POST",
    });
  },

  async getMyJobs(): Promise<MyJobsResponse> {
    if (IS_CLOUD_DEMO) return demoBackend.getMyJobs();
    return apiFetch<MyJobsResponse>("/api/jobs/mine");
  },

  async getJobByPin(jobPin: string): Promise<OwnedJobRecord> {
    if (IS_CLOUD_DEMO) return demoBackend.getJobByPin(jobPin);
    return apiFetch<OwnedJobRecord>(`/api/jobs/by-pin/${encodeURIComponent(jobPin)}`);
  },

  async performJobAction(
    jobPin: string,
    action: "cancel" | "mark_received" | "report_defect",
    note?: string,
  ): Promise<OwnedJobRecord> {
    if (IS_CLOUD_DEMO) return demoBackend.performJobAction(jobPin, action, note);
    return apiFetch<OwnedJobRecord>(`/api/jobs/${encodeURIComponent(jobPin)}/action`, {
      method: "POST",
      body: JSON.stringify({ action, note }),
    });
  },

  async getOperatorOverview(): Promise<OperatorOverview> {
    if (IS_CLOUD_DEMO) return demoBackend.getOperatorOverview();
    return apiFetch<OperatorOverview>("/api/operator/overview");
  },

  async resolveRefund(jobPin: string): Promise<{ ok: boolean; queue_id: string; refunded_amount: number }> {
    if (IS_CLOUD_DEMO) return demoBackend.resolveRefund(jobPin);
    return apiFetch("/api/operator/refund", {
      method: "POST",
      body: JSON.stringify({ job_pin: jobPin }),
    });
  },

  async setOperatorMachineStatus(machine_status: MachineStatus, status_message: string | null = null): Promise<void> {
    if (IS_CLOUD_DEMO) return demoBackend.setMachineStatus(machine_status, status_message);
    await apiFetch("/api/operator/machine-status", {
      method: "POST",
      body: JSON.stringify({ machine_status, status_message }),
    });
  },

  subscribeLive(onMessage: (msg: LiveWsMessage) => void): () => void {
    if (IS_CLOUD_DEMO) {
      return demoBackend.subscribe(onMessage);
    }

    let ws: WebSocket | null = null;
    let closed = false;
    let retryTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(`${proto}//${window.location.host}/ws/live`);
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as LiveWsMessage;
          onMessage(parsed);
        } catch {
          // ignore malformed frames
        }
      };
      ws.onclose = () => {
        if (!closed) {
          retryTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      ws?.close();
    };
  },
};
