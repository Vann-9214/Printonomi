# Phase 1 Data Model: Increment 1

**Feature**: `001-increment1-web-kiosk-ui`
**Database**: SQLite 3 (WAL mode) at `backend/data/printonomi.db`

## 1. `system_settings` (Singleton Row `id = 1`)

Stores Operator-configurable pricing, upload bounds, and hardware capability flags shared across `/web-ui` and `/kiosk-ui`.

| Field | Type | Constraints / Defaults | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY CHECK (id = 1)` | Enforces singleton configuration row |
| `bw_price_per_page` | `REAL` | `NOT NULL CHECK (bw_price_per_page >= 0.50 AND bw_price_per_page <= 500.00)` Default `2.00` | PHP price per A4 B&W page |
| `color_price_per_page` | `REAL` | `NOT NULL CHECK (color_price_per_page >= 0.50 AND color_price_per_page <= 500.00)` Default `5.00` | PHP price per A4 Color page |
| `supports_color` | `INTEGER` | `NOT NULL CHECK (supports_color IN (0, 1))` Default `1` (`true`) | `1` = B&W + Color enabled; `0` = locks UI to B&W only |
| `max_upload_mb` | `INTEGER` | `NOT NULL CHECK (max_upload_mb BETWEEN 1 AND 100)` Default `25` | Max accepted PDF upload size in megabytes |
| `pickup_timeout_minutes` | `INTEGER` | `NOT NULL CHECK (pickup_timeout_minutes BETWEEN 5 AND 240)` Default `30` | Auto-hide timeout for finished `Queue ID`s on Kiosk Pick-Up board |
| `local_wifi_ssid` | `TEXT` | `NOT NULL` Default `'Printonomi-Kiosk'` | Displayed on Kiosk Wi-Fi QR helper |
| `updated_at` | `TEXT` | `NOT NULL` (ISO-8601 UTC) | Timestamp of last Operator update |

---

## 2. `jobs` (Staged, Active Queue & Pick-Up Records)

Designed forward-compatibly for Increments 1–4 while enforcing strict public vs. private projection boundaries.

| Field | Type | Constraints / Defaults | Description |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PRIMARY KEY` (UUID v4) | Internal job primary key |
| `queue_id` | `TEXT` | `NOT NULL UNIQUE` (Format `^Q-\d{3,4}$`, e.g., `Q-101`) | Public identifier safe for Kiosk display |
| `job_pin` | `TEXT` | `NOT NULL UNIQUE` (6 chars from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, `^[2-9A-HJ-KM-NP-Z]{6}$`) | Private secret PIN; NEVER serialized to public Kiosk endpoints |
| `filename_redacted` | `TEXT` | `NOT NULL MAX LENGTH 255` | Displayed ONLY to owning customer session; NEVER sent to Kiosk |
| `total_pdf_pages` | `INTEGER` | `NOT NULL CHECK (total_pdf_pages >= 1 AND total_pdf_pages <= 1000)` | Total pages parsed from PDF |
| `bw_pages_json` | `TEXT` | `NOT NULL` (JSON sorted int array, e.g., `[1,2,3,4,5]`) | Deduplicated 1-based page numbers printed in B&W |
| `color_pages_json` | `TEXT` | `NOT NULL` (JSON sorted int array, e.g., `[6]`) | Deduplicated 1-based page numbers printed in Color |
| `copies` | `INTEGER` | `NOT NULL CHECK (copies BETWEEN 1 AND 99)` Default `1` | Number of copies |
| `unit_bw_price` | `REAL` | `NOT NULL CHECK (unit_bw_price >= 0)` | Snapshot of B&W rate at job creation |
| `unit_color_price` | `REAL` | `NOT NULL CHECK (unit_color_price >= 0)` | Snapshot of Color rate at job creation |
| `total_price` | `REAL` | `NOT NULL CHECK (total_price > 0)` | `((len(bw_pages) * unit_bw_price) + (len(color_pages) * unit_color_price)) * copies` |
| `payment_method` | `TEXT` | `NOT NULL CHECK (payment_method IN ('cashless', 'coins'))` | Selected payment channel |
| `coins_inserted` | `REAL` | `NOT NULL DEFAULT 0.0 CHECK (coins_inserted >= 0)` | Tallied coin amount during Kiosk coin session |
| `excess_credit` | `REAL` | `NOT NULL DEFAULT 0.0 CHECK (excess_credit >= 0)` | Leftover coin credit (`max(0, coins_inserted - total_price)`) |
| `status` | `TEXT` | `NOT NULL CHECK (status IN ('unpaid_staged', 'queued', 'paused', 'printing', 'ready_for_pickup', 'done', 'failed', 'cancelled', 'expired'))` | Current job lifecycle state |
| `expected_sheets` | `INTEGER` | `NOT NULL CHECK (expected_sheets >= 1)` | `(len(bw_pages) + len(color_pages)) * copies + (1 if payment_method == 'cashless' else 0)` |
| `dispensed_sheets` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (dispensed_sheets >= 0)` | Simulated/sensor sheet counter |
| `user_mode` | `TEXT` | `NOT NULL CHECK (user_mode IN ('guest', 'registered'))` Default `'guest'` | Customer session mode |
| `defect_report_note` | `TEXT` | `NULLABLE MAX LENGTH 500` | Optional customer-reported print quality issue |
| `created_at` | `TEXT` | `NOT NULL` (ISO-8601 UTC) | Creation timestamp |
| `paid_at` | `TEXT` | `NULLABLE` (ISO-8601 UTC) | Queue admission timestamp (defines FIFO queue order!) |
| `completed_at` | `TEXT` | `NULLABLE` (ISO-8601 UTC) | Print completion timestamp |

### Validation & Pricing Invariants
1. **Disjoint Page Sets**: `bw_pages` and `color_pages` MUST have zero overlap (`set(bw_pages) & set(color_pages) == empty`), every page index MUST satisfy `1 <= p <= total_pdf_pages`, and `len(bw_pages) + len(color_pages) >= 1`.
2. **Monochrome Enforcement**: When `system_settings.supports_color == 0`, `len(color_pages)` MUST equal `0`.
3. **Paid-Only Queue Projection**: Jobs with `status = 'unpaid_staged'`, `'cancelled'`, or `'expired'` MUST NEVER appear in Kiosk `QueueBoard` or `PickupBoard` queries. FIFO order for `'queued'` jobs is strictly `ORDER BY paid_at ASC, created_at ASC`.

### Job State Transitions
```text
unpaid_staged ──(full coin/e-wallet payment)──> queued ──(reaches front)──> printing ──(sheets verified)──> ready_for_pickup ──(marked received / timeout)──> done
      │                                           │                            │
      ├──(60s coin timeout / user cancel)──> cancelled / expired               └──(paper jam / out of paper)──> paused ──(operator resumes)──> printing
      │                                           │                                                                └──(user cancels via PIN)──> cancelled
      └───────────────────────────────────────────┴──(user cancels before printing)──> cancelled
```

---

## 3. `kiosk_runtime_state` (In-Memory + Persisted Singleton `id = 1`)

Tracks machine health, active coin session countdown, and PIN brute-force rate limiting.

| Field | Type | Constraints / Defaults | Description |
| :--- | :--- | :--- | :--- |
| `machine_status` | `TEXT` | `IN ('online_ready', 'offline_coin_only', 'paused_out_of_paper', 'paused_paper_jam', 'paused_printer_offline')` Default `'online_ready'` | Drives both Web & Kiosk status banners |
| `status_message` | `TEXT` | `NULLABLE MAX LENGTH 200` | Human-readable maintenance detail |
| `failed_pin_attempts` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (failed_pin_attempts >= 0)` | Increments on wrong Kiosk PIN; resets to `0` on valid PIN or lockout expiry |
| `pin_locked_until` | `TEXT` | `NULLABLE` (ISO-8601 UTC) | Set to `now + 60 seconds` when `failed_pin_attempts >= 5` |
| `active_coin_job_id` | `TEXT` | `NULLABLE` | Job currently in 60-second Kiosk coin insertion window |
| `coin_session_expires_at` | `TEXT` | `NULLABLE` (ISO-8601 UTC) | Resets to `now + 60 seconds` on each coin insertion event |
