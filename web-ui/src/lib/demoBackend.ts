/**
 * In-Browser Mock Backend for Cloud Portfolio Demo Mode (VITE_DEMO_MODE=true).
 * Lets portfolio visitors experience the complete Printonomi flow on Vercel/Netlify/GitHub Pages
 * with zero server required, while Pi production builds talk strictly to FastAPI.
 */

import {
  KIOSK_LOCKOUT_ATTEMPTS,
  KIOSK_LOCKOUT_SECONDS,
  PIN_ALPHABET,
  WALKIN_COIN_WINDOW_SECONDS,
  type ActiveCoinSession,
  type AuthSessionState,
  type HealthStatus,
  type LiveWsMessage,
  type MachineStatus,
  type MyJobsResponse,
  type OperatorOverview,
  type OwnedJobRecord,
  type PublicQueueSnapshot,
  type StagePreviewRequest,
  type SystemSettings,
  type User,
} from "@shared/contracts/types";
import { computePriceSummary } from "./pageRange";

const STORAGE_KEY = "printonomi_cloud_demo_state_v1";

interface DemoUserRecord extends User {
  password: string;
}

interface DemoJobRecord extends OwnedJobRecord {
  user_id: string | null;
}

interface DemoState {
  settings: SystemSettings;
  users: DemoUserRecord[];
  currentUserId: string | null;
  jobs: DemoJobRecord[];
  machine_status: MachineStatus;
  status_message: string | null;
  failed_pin_attempts: number;
  pin_locked_until: string | null;
  active_coin_job_id: string | null;
  coin_session_expires_at: string | null;
  queueSeq: number;
}

type Listener = (msg: LiveWsMessage) => void;
const listeners = new Set<Listener>();

function emit(event: LiveWsMessage["event"], payload: Record<string, unknown>) {
  const msg: LiveWsMessage = { event, payload };
  listeners.forEach((fn) => fn(msg));
}

function nowIso(offsetSeconds = 0): string {
  return new Date(Date.now() + offsetSeconds * 1000).toISOString();
}

function randomPin(existing: Set<string>): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    let out = "";
    for (let i = 0; i < 6; i++) {
      out += PIN_ALPHABET[Math.floor(Math.random() * PIN_ALPHABET.length)];
    }
    if (!existing.has(out)) return out;
  }
  return "7K3M9P";
}

function buildSeedState(): DemoState {
  const studentId = "u_demo_student";
  const adminId = "u_demo_operator";

  return {
    settings: {
      bw_price_per_page: 2.0,
      color_price_per_page: 5.0,
      supports_color: true,
      max_upload_mb: 25,
      pickup_timeout_minutes: 30,
      local_wifi_ssid: "Printonomi-Kiosk",
      updated_at: nowIso(-600),
    },
    users: [
      {
        id: studentId,
        display_name: "Juan Dela Cruz",
        email: "juan@student.edu.ph",
        password: "printonomi123",
        role: "customer",
        created_at: nowIso(-86400),
      },
      {
        id: adminId,
        display_name: "Shop Admin",
        email: "admin@printonomi.local",
        password: "admin1234",
        role: "operator",
        created_at: nowIso(-172800),
      },
    ],
    currentUserId: null,
    machine_status: "online_ready",
    status_message: null,
    failed_pin_attempts: 0,
    pin_locked_until: null,
    active_coin_job_id: null,
    coin_session_expires_at: null,
    queueSeq: 106,
    jobs: [
      {
        job_id: "demo-job-101",
        user_id: null,
        queue_id: "Q-101",
        job_pin: "R2K8M4",
        filename: "Lab_Manual_Week1.pdf",
        status: "ready_for_pickup",
        queue_position: null,
        total_pdf_pages: 4,
        bw_pages: [1, 2, 3, 4],
        color_pages: [],
        bw_pages_count: 4,
        color_pages_count: 0,
        copies: 1,
        unit_bw_price: 2,
        unit_color_price: 5,
        total_price: 8,
        payment_method: "coins",
        coins_inserted: 8,
        excess_credit: 0,
        dispensed_sheets: 4,
        expected_sheets: 4,
        pdf_purged: true,
        defect_report_note: null,
        coin_window_expires_at: null,
        created_at: nowIso(-900),
        paid_at: nowIso(-880),
        completed_at: nowIso(-420),
      },
      {
        job_id: "demo-job-102",
        user_id: studentId,
        queue_id: "Q-102",
        job_pin: "V9P3N7",
        filename: "ECE_Circuit_Diagram.pdf",
        status: "ready_for_pickup",
        queue_position: null,
        total_pdf_pages: 3,
        bw_pages: [1, 2],
        color_pages: [3],
        bw_pages_count: 2,
        color_pages_count: 1,
        copies: 1,
        unit_bw_price: 2,
        unit_color_price: 5,
        total_price: 9,
        payment_method: "cashless",
        coins_inserted: 0,
        excess_credit: 0,
        dispensed_sheets: 4,
        expected_sheets: 4,
        pdf_purged: true,
        defect_report_note: null,
        coin_window_expires_at: null,
        created_at: nowIso(-720),
        paid_at: nowIso(-700),
        completed_at: nowIso(-260),
      },
      {
        job_id: "demo-job-103",
        user_id: null,
        queue_id: "Q-103",
        job_pin: "T5W2H8",
        filename: "Resume_2026.pdf",
        status: "ready_for_pickup",
        queue_position: null,
        total_pdf_pages: 2,
        bw_pages: [],
        color_pages: [1, 2],
        bw_pages_count: 0,
        color_pages_count: 2,
        copies: 1,
        unit_bw_price: 2,
        unit_color_price: 5,
        total_price: 10,
        payment_method: "cashless",
        coins_inserted: 0,
        excess_credit: 0,
        dispensed_sheets: 3,
        expected_sheets: 3,
        pdf_purged: true,
        defect_report_note: null,
        coin_window_expires_at: null,
        created_at: nowIso(-600),
        paid_at: nowIso(-580),
        completed_at: nowIso(-180),
      },
      {
        job_id: "demo-job-104",
        user_id: null,
        queue_id: "Q-104",
        job_pin: "M4D6X9",
        filename: "CpE481_Chapter2.pdf",
        status: "printing",
        queue_position: null,
        total_pdf_pages: 7,
        bw_pages: [1, 2, 3, 4, 5, 6, 7],
        color_pages: [],
        bw_pages_count: 7,
        color_pages_count: 0,
        copies: 1,
        unit_bw_price: 2,
        unit_color_price: 5,
        total_price: 14,
        payment_method: "cashless",
        coins_inserted: 0,
        excess_credit: 0,
        dispensed_sheets: 3,
        expected_sheets: 8,
        pdf_purged: false,
        defect_report_note: null,
        coin_window_expires_at: null,
        created_at: nowIso(-300),
        paid_at: nowIso(-290),
        completed_at: null,
      },
      {
        job_id: "demo-job-105",
        user_id: studentId,
        queue_id: "Q-105",
        job_pin: "7K3M9P",
        filename: "Thesis_Chapter1_Final.pdf",
        status: "unpaid_staged",
        queue_position: null,
        total_pdf_pages: 6,
        bw_pages: [1, 2, 3, 4, 5],
        color_pages: [6],
        bw_pages_count: 5,
        color_pages_count: 1,
        copies: 2,
        unit_bw_price: 2,
        unit_color_price: 5,
        total_price: 30,
        payment_method: "coins",
        coins_inserted: 0,
        excess_credit: 0,
        dispensed_sheets: 0,
        expected_sheets: 12,
        pdf_purged: false,
        defect_report_note: null,
        coin_window_expires_at: nowIso(114),
        created_at: nowIso(-60),
        paid_at: null,
        completed_at: null,
      },
      {
        job_id: "demo-job-106",
        user_id: null,
        queue_id: "Q-106",
        job_pin: "N8C4F2",
        filename: "Quiz_Reviewer.pdf",
        status: "queued",
        queue_position: 1,
        total_pdf_pages: 4,
        bw_pages: [1, 2, 3, 4],
        color_pages: [],
        bw_pages_count: 4,
        color_pages_count: 0,
        copies: 1,
        unit_bw_price: 2,
        unit_color_price: 5,
        total_price: 8,
        payment_method: "coins",
        coins_inserted: 10,
        excess_credit: 2,
        dispensed_sheets: 0,
        expected_sheets: 4,
        pdf_purged: false,
        defect_report_note: null,
        coin_window_expires_at: null,
        created_at: nowIso(-120),
        paid_at: nowIso(-100),
        completed_at: null,
      },
      {
        job_id: "demo-job-089",
        user_id: studentId,
        queue_id: "Q-089",
        job_pin: "H6R4B2",
        filename: "Lab_Report_3.pdf",
        status: "done",
        queue_position: null,
        total_pdf_pages: 10,
        bw_pages: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        color_pages: [],
        bw_pages_count: 10,
        color_pages_count: 0,
        copies: 1,
        unit_bw_price: 2,
        unit_color_price: 5,
        total_price: 20,
        payment_method: "coins",
        coins_inserted: 20,
        excess_credit: 0,
        dispensed_sheets: 10,
        expected_sheets: 10,
        pdf_purged: true,
        defect_report_note: null,
        coin_window_expires_at: null,
        created_at: nowIso(-86400),
        paid_at: nowIso(-86350),
        completed_at: nowIso(-86200),
      },
    ],
  };
}

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoState;
    }
  } catch {
    // Ignore parse error and rebuild seed
  }
  const seed = buildSeedState();
  saveState(seed);
  return seed;
}

function saveState(state: DemoState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota error
  }
}

function stripPassword(u: DemoUserRecord): User {
  return {
    id: u.id,
    display_name: u.display_name,
    email: u.email,
    role: u.role,
    created_at: u.created_at,
  };
}

function computeQueueSnapshot(state: DemoState): PublicQueueSnapshot {
  const printing = state.jobs.find((j) => j.status === "printing" || j.status === "paused") ?? null;
  const queued = state.jobs
    .filter((j) => j.status === "queued")
    .sort((a, b) => (a.paid_at || a.created_at).localeCompare(b.paid_at || b.created_at));
  const pickup = state.jobs
    .filter((j) => j.status === "ready_for_pickup")
    .sort((a, b) => (b.completed_at || "").localeCompare(a.completed_at || ""));

  const pendingSheets =
    (printing ? printing.expected_sheets - printing.dispensed_sheets : 0) +
    queued.reduce((acc, j) => acc + j.expected_sheets, 0);

  return {
    machine_status: state.machine_status,
    status_message: state.status_message,
    summary: {
      active_jobs_count: (printing ? 1 : 0) + queued.length,
      ready_pickup_count: pickup.length,
      estimated_wait_minutes: pendingSheets > 0 ? Math.max(1, Math.ceil(pendingSheets / 8)) : 0,
    },
    now_printing: printing
      ? {
          queue_id: printing.queue_id,
          status: printing.status === "paused" ? "paused" : "printing",
          dispensed_sheets: printing.dispensed_sheets,
          expected_sheets: printing.expected_sheets,
        }
      : null,
    queued: queued.map((j, i) => ({
      queue_id: j.queue_id,
      status: "queued" as const,
      expected_sheets: j.expected_sheets,
      position: i + 1,
    })),
    ready_for_pickup: pickup.map((j) => ({
      queue_id: j.queue_id,
      completed_at: j.completed_at || nowIso(),
    })),
  };
}

function promoteNext(state: DemoState): void {
  if (state.machine_status !== "online_ready" && state.machine_status !== "offline_coin_only") return;
  if (state.jobs.some((j) => j.status === "printing" || j.status === "paused")) return;
  const next = state.jobs
    .filter((j) => j.status === "queued")
    .sort((a, b) => (a.paid_at || a.created_at).localeCompare(b.paid_at || b.created_at))[0];
  if (next) {
    next.status = "printing";
  }
}

function getActiveCoinSession(state: DemoState): ActiveCoinSession | null {
  if (!state.active_coin_job_id) return null;
  const job = state.jobs.find((j) => j.job_id === state.active_coin_job_id);
  if (!job) return null;
  const expMs = state.coin_session_expires_at ? Date.parse(state.coin_session_expires_at) : 0;
  const secs = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
  return {
    job_id: job.job_id,
    queue_id: job.queue_id,
    total_price: job.total_price,
    coins_inserted: job.coins_inserted,
    remaining_due: Number(Math.max(0, job.total_price - job.coins_inserted).toFixed(2)),
    excess_credit: job.excess_credit,
    expires_at: state.coin_session_expires_at,
    seconds_left: secs,
    status: job.status,
  };
}

function getLockoutRemaining(state: DemoState): number {
  if (!state.pin_locked_until) return 0;
  const diff = Math.floor((Date.parse(state.pin_locked_until) - Date.now()) / 1000);
  if (diff <= 0) {
    state.failed_pin_attempts = 0;
    state.pin_locked_until = null;
    return 0;
  }
  return diff;
}

export const demoBackend = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  resetAll(): void {
    const fresh = buildSeedState();
    saveState(fresh);
    emit("queue_updated", computeQueueSnapshot(fresh) as unknown as Record<string, unknown>);
    emit("config_updated", fresh.settings as unknown as Record<string, unknown>);
  },

  async getMe(): Promise<AuthSessionState> {
    const state = loadState();
    const user = state.users.find((u) => u.id === state.currentUserId) ?? null;
    return { authenticated: Boolean(user), user: user ? stripPassword(user) : null };
  },

  async login(email: string, password: string): Promise<{ user: User }> {
    const state = loadState();
    const match = state.users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password,
    );
    if (!match) {
      throw new Error("Invalid email address or password.");
    }
    state.currentUserId = match.id;
    saveState(state);
    return { user: stripPassword(match) };
  },

  async register(display_name: string, email: string, password: string): Promise<{ user: User }> {
    const state = loadState();
    const cleanEmail = email.trim().toLowerCase();
    if (password.length < 8) {
      throw new Error("Password must be at least 8 characters.");
    }
    if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error("An account with this email already exists.");
    }
    const created: DemoUserRecord = {
      id: `u_${Date.now()}`,
      display_name: display_name.trim(),
      email: cleanEmail,
      password,
      role: "customer",
      created_at: nowIso(),
    };
    state.users.push(created);
    state.currentUserId = created.id;
    saveState(state);
    return { user: stripPassword(created) };
  },

  async logout(): Promise<void> {
    const state = loadState();
    state.currentUserId = null;
    saveState(state);
  },

  async getConfig(): Promise<SystemSettings> {
    return loadState().settings;
  },

  async updateConfig(updates: Partial<SystemSettings>): Promise<SystemSettings> {
    const state = loadState();
    const current = state.users.find((u) => u.id === state.currentUserId);
    if (!current || current.role !== "operator") {
      throw new Error("Operator permissions are required.");
    }
    state.settings = {
      ...state.settings,
      ...updates,
      updated_at: nowIso(),
    };
    saveState(state);
    emit("config_updated", state.settings as unknown as Record<string, unknown>);
    return state.settings;
  },

  async getHealth(): Promise<HealthStatus> {
    const state = loadState();
    const lock = getLockoutRemaining(state);
    saveState(state);
    return {
      status: "ok",
      machine_status: state.machine_status,
      status_message: state.status_message,
      env: "cloud-portfolio-demo",
      active_coin_session: getActiveCoinSession(state),
      pin_lockout_seconds: lock,
    };
  },

  async getPublicQueue(): Promise<PublicQueueSnapshot> {
    const state = loadState();
    promoteNext(state);
    saveState(state);
    return computeQueueSnapshot(state);
  },

  async stagePreview(body: StagePreviewRequest): Promise<OwnedJobRecord> {
    const state = loadState();
    const calc = computePriceSummary({
      bwPages: body.bw_pages,
      colorPages: state.settings.supports_color ? body.color_pages : [],
      copies: body.copies,
      bwRate: state.settings.bw_price_per_page,
      colorRate: state.settings.color_price_per_page,
      paymentMethod: body.payment_method,
    });
    if (calc.selectedCount < 1) {
      throw new Error("Select at least one page to print.");
    }

    state.queueSeq += 1;
    const existingPins = new Set(state.jobs.map((j) => j.job_pin || ""));
    const isPaid = Boolean(body.mark_paid && body.payment_method === "cashless");
    const ts = nowIso();
    const job: DemoJobRecord = {
      job_id: `demo-job-${Date.now()}`,
      user_id: state.currentUserId,
      queue_id: `Q-${state.queueSeq}`,
      job_pin: randomPin(existingPins),
      filename: body.filename,
      status: isPaid ? "queued" : "unpaid_staged",
      queue_position: null,
      total_pdf_pages: body.total_pdf_pages,
      bw_pages: [...body.bw_pages],
      color_pages: [...body.color_pages],
      bw_pages_count: calc.bwCount,
      color_pages_count: calc.colorCount,
      copies: body.copies,
      unit_bw_price: state.settings.bw_price_per_page,
      unit_color_price: state.settings.color_price_per_page,
      total_price: calc.totalPrice,
      payment_method: body.payment_method,
      coins_inserted: 0,
      excess_credit: 0,
      dispensed_sheets: 0,
      expected_sheets: calc.expectedSheets,
      pdf_purged: false,
      defect_report_note: null,
      coin_window_expires_at: null,
      created_at: ts,
      paid_at: isPaid ? ts : null,
      completed_at: null,
    };
    state.jobs.unshift(job);
    if (isPaid) promoteNext(state);
    saveState(state);
    if (isPaid) emit("queue_updated", computeQueueSnapshot(state) as unknown as Record<string, unknown>);
    return job;
  },

  async startCoinWindow(jobPin: string): Promise<{ coin_window_expires_at: string; seconds_left: number }> {
    const state = loadState();
    const job = state.jobs.find((j) => j.job_pin === jobPin.toUpperCase());
    if (!job) throw new Error("Job not found.");
    if (!job.coin_window_expires_at) {
      job.coin_window_expires_at = nowIso(WALKIN_COIN_WINDOW_SECONDS);
      saveState(state);
    }
    const left = Math.max(
      0,
      Math.floor((Date.parse(job.coin_window_expires_at) - Date.now()) / 1000),
    );
    return { coin_window_expires_at: job.coin_window_expires_at, seconds_left: left };
  },

  async getMyJobs(): Promise<MyJobsResponse> {
    const state = loadState();
    if (!state.currentUserId) throw new Error("Sign in required.");
    const owned = state.jobs.filter((j) => j.user_id === state.currentUserId);
    const activeStatuses = new Set(["unpaid_staged", "queued", "paused", "printing", "ready_for_pickup"]);
    const queued = state.jobs
      .filter((j) => j.status === "queued")
      .sort((a, b) => (a.paid_at || a.created_at).localeCompare(b.paid_at || b.created_at));

    const mapPos = (j: DemoJobRecord): OwnedJobRecord => ({
      ...j,
      queue_position: j.status === "queued" ? queued.findIndex((q) => q.job_id === j.job_id) + 1 : null,
    });

    return {
      active_jobs: owned.filter((j) => activeStatuses.has(j.status)).map(mapPos),
      history_jobs: owned.filter((j) => !activeStatuses.has(j.status)).map(mapPos),
    };
  },

  async getJobByPin(rawPin: string): Promise<OwnedJobRecord> {
    const cleaned = rawPin.trim().toUpperCase();
    if (/^Q-?\d{1,5}$/i.test(cleaned)) {
      throw new Error("Queue IDs (e.g., Q-104) are public display codes. Enter your 6-character Job PIN.");
    }
    const state = loadState();
    const job = state.jobs.find((j) => j.job_pin === cleaned);
    if (!job) throw new Error("No job matched that 6-character Job PIN.");
    return job;
  },

  async performJobAction(
    rawPin: string,
    action: "cancel" | "mark_received" | "report_defect",
    note?: string,
  ): Promise<OwnedJobRecord> {
    const state = loadState();
    const job = state.jobs.find((j) => j.job_pin === rawPin.trim().toUpperCase());
    if (!job) throw new Error("Job not found.");
    if (action === "cancel") {
      if (job.status !== "unpaid_staged" && job.status !== "queued") {
        throw new Error("Cancellation is locked once printing has started or completed.");
      }
      job.status = "cancelled";
      job.pdf_purged = true;
      job.completed_at = nowIso();
    } else if (action === "mark_received") {
      job.status = "done";
      job.pdf_purged = true;
      job.completed_at = job.completed_at || nowIso();
    } else if (action === "report_defect") {
      job.defect_report_note = note || "Customer reported a print defect.";
    }
    saveState(state);
    emit("queue_updated", computeQueueSnapshot(state) as unknown as Record<string, unknown>);
    return job;
  },

  async getOperatorOverview(): Promise<OperatorOverview> {
    const state = loadState();
    const refunds = state.jobs.filter((j) => j.excess_credit > 0);
    return {
      settings: state.settings,
      machine_status: state.machine_status,
      status_message: state.status_message,
      stats: {
        total_jobs_today: state.jobs.length,
        paid_revenue_php: Number(
          state.jobs
            .filter((j) => j.paid_at)
            .reduce((sum, j) => sum + j.total_price, 0)
            .toFixed(2),
        ),
        active_queue_count: state.jobs.filter((j) => ["queued", "printing", "paused"].includes(j.status)).length,
        pending_refunds_count: refunds.length,
      },
      pending_refunds: refunds.map((r) => ({
        job_id: r.job_id,
        queue_id: r.queue_id,
        job_pin: r.job_pin || "",
        excess_credit: r.excess_credit,
        status: r.status,
        created_at: r.created_at,
      })),
    };
  },

  async resolveRefund(jobPin: string): Promise<{ ok: boolean; queue_id: string; refunded_amount: number }> {
    const state = loadState();
    const job = state.jobs.find((j) => j.job_pin === jobPin.trim().toUpperCase());
    if (!job) throw new Error("No job found for that PIN.");
    const amount = job.excess_credit;
    job.excess_credit = 0;
    saveState(state);
    return { ok: true, queue_id: job.queue_id, refunded_amount: amount };
  },

  async setMachineStatus(machine_status: MachineStatus, status_message: string | null = null): Promise<void> {
    const state = loadState();
    state.machine_status = machine_status;
    state.status_message = status_message;
    if (machine_status.startsWith("paused_")) {
      state.jobs.forEach((j) => {
        if (j.status === "printing") j.status = "paused";
      });
    } else {
      state.jobs.forEach((j) => {
        if (j.status === "paused") j.status = "printing";
      });
      promoteNext(state);
    }
    saveState(state);
    emit("machine_status_changed", { machine_status, status_message });
    emit("queue_updated", computeQueueSnapshot(state) as unknown as Record<string, unknown>);
  },

  async advancePrintSheet(sheets = 1): Promise<void> {
    const state = loadState();
    promoteNext(state);
    const printing = state.jobs.find((j) => j.status === "printing");
    if (printing) {
      printing.dispensed_sheets = Math.min(printing.expected_sheets, printing.dispensed_sheets + sheets);
      if (printing.dispensed_sheets >= printing.expected_sheets) {
        printing.status = "ready_for_pickup";
        printing.pdf_purged = true;
        printing.completed_at = nowIso();
        promoteNext(state);
      }
      saveState(state);
      emit("queue_updated", computeQueueSnapshot(state) as unknown as Record<string, unknown>);
    }
  },

  async kioskVerifyPin(rawPin: string): Promise<{ session: ActiveCoinSession }> {
    const state = loadState();
    const lock = getLockoutRemaining(state);
    if (lock > 0) {
      throw new Error(`Keypad locked for ${lock}s due to repeated wrong PINs.`);
    }
    const cleaned = rawPin.trim().toUpperCase();
    if (/^Q-?\d{1,5}$/i.test(cleaned)) {
      throw new Error("Queue ID rejected — enter your private 6-character Job PIN.");
    }
    const job = state.jobs.find((j) => j.job_pin === cleaned);
    if (!job) {
      state.failed_pin_attempts += 1;
      if (state.failed_pin_attempts >= KIOSK_LOCKOUT_ATTEMPTS) {
        state.pin_locked_until = nowIso(KIOSK_LOCKOUT_SECONDS);
        saveState(state);
        throw new Error(`5 wrong PINs. Keypad locked for ${KIOSK_LOCKOUT_SECONDS}s.`);
      }
      saveState(state);
      throw new Error(
        `Incorrect PIN. ${KIOSK_LOCKOUT_ATTEMPTS - state.failed_pin_attempts} attempt(s) left.`,
      );
    }
    state.failed_pin_attempts = 0;
    state.pin_locked_until = null;
    if (job.status !== "unpaid_staged") {
      saveState(state);
      throw new Error(`Job ${job.queue_id} is already "${job.status}".`);
    }
    state.active_coin_job_id = job.job_id;
    state.coin_session_expires_at = nowIso(WALKIN_COIN_WINDOW_SECONDS);
    saveState(state);
    return { session: getActiveCoinSession(state)! };
  },

  async kioskInsertCoin(pesoValue: number): Promise<ActiveCoinSession | null> {
    const state = loadState();
    if (!state.active_coin_job_id) throw new Error("No active coin session.");
    const job = state.jobs.find((j) => j.job_id === state.active_coin_job_id);
    if (!job) throw new Error("Active job not found.");

    job.coins_inserted = Number((job.coins_inserted + pesoValue).toFixed(2));
    state.coin_session_expires_at = nowIso(WALKIN_COIN_WINDOW_SECONDS);
    if (job.coins_inserted >= job.total_price) {
      job.excess_credit = Number(Math.max(0, job.coins_inserted - job.total_price).toFixed(2));
      job.status = "queued";
      job.paid_at = nowIso();
      job.coin_window_expires_at = null;
      promoteNext(state);
      if (job.excess_credit === 0) {
        state.active_coin_job_id = null;
        state.coin_session_expires_at = null;
      }
    }
    saveState(state);
    emit("queue_updated", computeQueueSnapshot(state) as unknown as Record<string, unknown>);
    return getActiveCoinSession(state);
  },

  async kioskCoinAction(action: "cancel" | "log-excess-refund"): Promise<void> {
    const state = loadState();
    const job = state.jobs.find((j) => j.job_id === state.active_coin_job_id);
    if (action === "cancel" && job && job.status === "unpaid_staged") {
      job.status = "cancelled";
      job.pdf_purged = true;
    }
    state.active_coin_job_id = null;
    state.coin_session_expires_at = null;
    saveState(state);
    emit("queue_updated", computeQueueSnapshot(state) as unknown as Record<string, unknown>);
  },
};
