# Phase 1 Interface Contracts: REST API, WebSocket & Loopback Guard

**Feature**: `001-increment1-web-kiosk-ui`
**Base URL (Local PC Dev / Pi Local)**: `http://localhost:8000`

## 1. Security & Loopback Boundary Contract

- **Public / Customer Endpoints** (`/`, `/api/health`, `/api/config`, `/api/jobs/*`, `/api/queue/public`, `/ws/live`): Accessible from PC browsers, mobile phones on local Wi-Fi, and remote tunnel clients.
- **Kiosk-Restricted Paths** (`/kiosk`, `/api/kiosk/*`): FastAPI middleware MUST verify `request.client.host in ("127.0.0.1", "::1", "localhost")` and return `HTTP 403 Forbidden` to any external network IP.
- **Dev Simulation Endpoints** (`/api/dev/*`): Enabled ONLY when `PRINTONOMI_ENV=development` (default for Increment 1 local PC checking); disabled (`HTTP 404`) in `production`.

---

## 2. REST API Endpoints

### `GET /api/health`
Returns server liveness, environment mode, and machine status summary.
- **Response `200 OK`**:
```json
{
  "ok": true,
  "env": "development",
  "machine_status": "online_ready",
  "status_message": null,
  "server_time": "2026-11-24T19:00:00Z"
}
```

### `GET /api/config`
Returns active pricing, upload limits, and machine capability flags for both `/web-ui` and `/kiosk-ui`.
- **Response `200 OK`**:
```json
{
  "bw_price_per_page": 2.0,
  "color_price_per_page": 5.0,
  "supports_color": true,
  "max_upload_mb": 25,
  "pickup_timeout_minutes": 30,
  "local_wifi_ssid": "Printonomi-Kiosk"
}
```

### `PUT /api/config`
Updates Operator configuration in SQLite and broadcasts `config_updated` over `/ws/live`.
- **Request Body**:
```json
{
  "bw_price_per_page": 3.0,
  "color_price_per_page": 6.0,
  "supports_color": true,
  "max_upload_mb": 25,
  "pickup_timeout_minutes": 30
}
```
- **Responses**: `200 OK` (updated config object) | `422 Unprocessable Entity` (out-of-range values).

### `POST /api/jobs/validate-pdf`
Multipart server-side verification confirming `%PDF-` magic header, size `<= max_upload_mb`, and readable page count via `pypdf` (without persisting the file permanently).
- **Request**: `multipart/form-data` with `file: UploadFile`
- **Response `200 OK`**:
```json
{
  "valid": true,
  "total_pages": 6,
  "size_bytes": 412800
}
```
- **Error `400 Bad Request` / `413 Payload Too Large`**:
```json
{
  "valid": false,
  "error_code": "INVALID_PDF_FORMAT",
  "message": "Only valid PDF documents (.pdf) up to 25 MB are accepted."
}
```

### `POST /api/jobs/stage-preview`
Creates a staged or demo-paid job record using authoritative server-side pricing math and issues `Queue ID` + `6-char Job PIN`.
- **Request Body**:
```json
{
  "filename": "Thesis_Chapter1.pdf",
  "total_pdf_pages": 6,
  "bw_pages": [1, 2, 3, 4, 5],
  "color_pages": [6],
  "copies": 2,
  "payment_method": "coins",
  "user_mode": "guest",
  "simulate_instant_paid": false
}
```
- **Response `201 Created`** (Returned ONLY to the creating customer session):
```json
{
  "job_id": "8f1d4b90-4a2c-4f88-9b55-123456789abc",
  "queue_id": "Q-105",
  "job_pin": "7K3M9P",
  "status": "unpaid_staged",
  "total_price": 30.0,
  "breakdown": {
    "bw_pages_count": 5,
    "color_pages_count": 1,
    "copies": 2,
    "unit_bw_price": 2.0,
    "unit_color_price": 5.0
  },
  "expected_sheets": 12
}
```

### `GET /api/jobs/by-pin/{job_pin}`
Customer dashboard lookup or action verification using the secret 6-character `Job PIN` (rate-limited). Never accepts a `Queue ID`.
- **Responses**: `200 OK` (customer-scoped job details including queue position, status, price, and allowed actions) | `400 Bad Request` (if `Queue ID` format supplied) | `404 Not Found` | `429 Too Many Requests` (lockout active).

### `GET /api/queue/public`
Strictly sanitized public queue projection consumed by `/kiosk-ui` (`QueueBoard` + `PickupBoard`) and public queue widgets. **Zero filenames, zero `job_pin` fields.**
- **Response `200 OK`**:
```json
{
  "machine_status": "online_ready",
  "status_message": null,
  "now_printing": {
    "queue_id": "Q-104",
    "status": "printing",
    "dispensed_sheets": 3,
    "expected_sheets": 8
  },
  "queued": [
    { "queue_id": "Q-105", "status": "queued", "expected_sheets": 12, "position": 1 }
  ],
  "ready_for_pickup": [
    { "queue_id": "Q-102", "completed_at": "2026-11-24T18:55:00Z" },
    { "queue_id": "Q-103", "completed_at": "2026-11-24T18:58:00Z" }
  ]
}
```

### `POST /api/kiosk/verify-pin` *(Loopback-Only)*
Validates a 6-character `Job PIN` entered on the Kiosk `AlphaNumPinPad`.
- **Request Body**: `{ "pin": "7K3M9P", "intent": "pay_coins" }` (`intent` in `"pay_coins" | "manage_job"`)
- **Responses**:
  - `200 OK`: Starts 60-second coin session (or returns sanitized manage options: `queue_id`, `status`, `total_price`, `coins_inserted`, `remaining_due`, `session_expires_at`—still excluding filename!).
  - `400 Bad Request`: `{ "error_code": "QUEUE_ID_NOT_ALLOWED", "message": "Public Queue IDs cannot be used as a Job PIN." }`
  - `401 Unauthorized`: `{ "error_code": "INVALID_PIN", "remaining_attempts": 3 }`
  - `429 Too Many Requests`: `{ "error_code": "PIN_LOCKED_OUT", "locked_until": "2026-11-24T19:05:00Z", "retry_after_seconds": 60 }`

### `POST /api/kiosk/coin-session/{action}` *(Loopback-Only)*
Handles Kiosk POS session actions: `cancel`, `apply-excess-credit` (with `target_pin`), or `log-excess-refund`.

### `POST /api/dev/simulate` *(Development Mode Only)*
Allows one-click panel demonstration of hardware/queue events on local PC:
- Actions: `insert_coin` (`amount`: `1 | 5 | 10 | 20`), `advance_print_sheet`, `set_machine_status` (`online_ready | offline_coin_only | paused_out_of_paper | paused_paper_jam | paused_printer_offline`), `seed_demo_queue`, `reset_demo`.

---

## 3. WebSocket Contract (`WS /ws/live`)

Server pushes JSON envelopes whenever pricing, queue state, coin counters, or machine health changes:

```json
{
  "event": "state_snapshot | config_updated | queue_updated | coin_pulse | machine_status_changed",
  "payload": { ... }
}
```
