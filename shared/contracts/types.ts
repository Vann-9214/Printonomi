/**
 * Printonomi Shared TypeScript Contracts
 * Matches specs/001-increment1-web-kiosk-ui/contracts/api-and-ws.md & data-model.md
 */

export const PIN_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ" as const;
export const PIN_LENGTH = 6 as const;
export const WALKIN_COIN_WINDOW_SECONDS = 120 as const;
export const KIOSK_LOCKOUT_ATTEMPTS = 5 as const;
export const KIOSK_LOCKOUT_SECONDS = 60 as const;

export type UserRole = "customer" | "operator";

export type MachineStatus =
  | "online_ready"
  | "offline_coin_only"
  | "paused_out_of_paper"
  | "paused_paper_jam"
  | "paused_printer_offline";

export type PaymentMethod = "cashless" | "coins";

export type EWalletProvider = "E-Wallet 1" | "E-Wallet 2" | "E-Wallet 3";

export type JobStatus =
  | "unpaid_staged"
  | "queued"
  | "paused"
  | "printing"
  | "ready_for_pickup"
  | "done"
  | "failed"
  | "cancelled"
  | "expired";

export interface User {
  id: string;
  display_name: string;
  email: string;
  role: UserRole;
  created_at?: string;
}

export interface AuthSessionState {
  authenticated: boolean;
  user: User | null;
}

export interface SystemSettings {
  bw_price_per_page: number;
  color_price_per_page: number;
  supports_color: boolean;
  max_upload_mb: number;
  pickup_timeout_minutes: number;
  local_wifi_ssid: string;
  updated_at: string;
}

export interface HealthStatus {
  status: "ok";
  machine_status: MachineStatus;
  status_message: string | null;
  env: string;
  active_coin_session: ActiveCoinSession | null;
  pin_lockout_seconds: number;
}

export interface OwnedJobRecord {
  job_id: string;
  queue_id: string;
  job_pin?: string;
  filename: string;
  status: JobStatus;
  queue_position: number | null;
  total_pdf_pages: number;
  bw_pages: number[];
  color_pages: number[];
  bw_pages_count: number;
  color_pages_count: number;
  copies: number;
  unit_bw_price: number;
  unit_color_price: number;
  total_price: number;
  payment_method: PaymentMethod;
  coins_inserted: number;
  excess_credit: number;
  dispensed_sheets: number;
  expected_sheets: number;
  pdf_purged: boolean;
  defect_report_note: string | null;
  coin_window_expires_at: string | null;
  created_at: string;
  paid_at: string | null;
  completed_at: string | null;
}

export interface MyJobsResponse {
  active_jobs: OwnedJobRecord[];
  history_jobs: OwnedJobRecord[];
}

/**
 * Strictly sanitized Public Queue Snapshot.
 * ZERO filenames, ZERO user emails, ZERO job_pin fields.
 */
export interface PublicQueuePrintingItem {
  queue_id: string;
  status: "printing" | "paused";
  dispensed_sheets: number;
  expected_sheets: number;
}

export interface PublicQueueQueuedItem {
  queue_id: string;
  status: "queued";
  expected_sheets: number;
  position: number;
}

export interface PublicQueuePickupItem {
  queue_id: string;
  completed_at: string;
}

export interface PublicQueueSnapshot {
  machine_status: MachineStatus;
  status_message: string | null;
  summary: {
    active_jobs_count: number;
    ready_pickup_count: number;
    estimated_wait_minutes: number;
  };
  now_printing: PublicQueuePrintingItem | null;
  queued: PublicQueueQueuedItem[];
  ready_for_pickup: PublicQueuePickupItem[];
}

export interface ActiveCoinSession {
  job_id: string;
  queue_id: string;
  total_price: number;
  coins_inserted: number;
  remaining_due: number;
  excess_credit: number;
  expires_at: string | null;
  seconds_left: number;
  status: JobStatus;
}

export interface StagePreviewRequest {
  filename: string;
  total_pdf_pages: number;
  bw_pages: number[];
  color_pages: number[];
  copies: number;
  payment_method: PaymentMethod;
  ewallet_provider?: EWalletProvider;
  mark_paid?: boolean;
}

export interface ValidatePdfResponse {
  valid: boolean;
  filename: string;
  size_bytes: number;
  total_pages: number;
}

export interface OperatorOverview {
  settings: SystemSettings;
  machine_status: MachineStatus;
  status_message: string | null;
  stats: {
    total_jobs_today: number;
    paid_revenue_php: number;
    active_queue_count: number;
    pending_refunds_count: number;
  };
  pending_refunds: Array<{
    job_id: string;
    queue_id: string;
    job_pin: string;
    excess_credit: number;
    status: JobStatus;
    created_at: string;
  }>;
}

export interface LiveWsMessage {
  event:
    | "state_snapshot"
    | "config_updated"
    | "queue_updated"
    | "coin_pulse"
    | "machine_status_changed";
  payload: Record<string, unknown>;
}
