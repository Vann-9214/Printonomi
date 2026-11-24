---
description: "Gated task list for Increment 1 — Stage A (FigCraft MCP UI Design & Sign-Off Gate) followed by Stage B (Monorepo Implementation)"
---

# Tasks: Increment 1 — Design-First UI Blueprint, Adaptive Web App, Kiosk POS Interface & Local Core Foundation

**Input**: Design documents from `/specs/001-increment1-web-kiosk-ui/`

**Prerequisites**: [plan.md](file:///C:/Users/Ivan/Documents/GitHub/Printonomi/specs/001-increment1-web-kiosk-ui/plan.md), [spec.md](file:///C:/Users/Ivan/Documents/GitHub/Printonomi/specs/001-increment1-web-kiosk-ui/spec.md), [research.md](file:///C:/Users/Ivan/Documents/GitHub/Printonomi/specs/001-increment1-web-kiosk-ui/research.md), [data-model.md](file:///C:/Users/Ivan/Documents/GitHub/Printonomi/specs/001-increment1-web-kiosk-ui/data-model.md), [contracts/figcraft-ui-spec.md](file:///C:/Users/Ivan/Documents/GitHub/Printonomi/specs/001-increment1-web-kiosk-ui/contracts/figcraft-ui-spec.md), [contracts/api-and-ws.md](file:///C:/Users/Ivan/Documents/GitHub/Printonomi/specs/001-increment1-web-kiosk-ui/contracts/api-and-ws.md)

**Execution Rule (Two-Stage Gate)**:
- **STAGE A (`Phase 1` + `Phase 2 / US1`, `T001`–`T009`)**: Build the complete design system and all **16 UI frames** in **FigCraft** via MCP, run compliance checks, and **STOP at `T009` for user review & sign-off**.
- **STAGE B (`Phase 3`–`Phase 9`, `T010`–`T052`)**: Execute **ONLY AFTER** the user explicitly approves the FigCraft UI at `T009`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (independent pages/files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to `US1` (FigCraft Design Gate), `US2` (Web Upload/Settings), `US3` (Kiosk Queue/PIN), `US4` (Kiosk Coin/Fault Flows), or `US5` (Checkout/Tracker/Operator)

---

## Phase 1: Stage A Setup — FigCraft MCP Workspace, Variables & Component Library

**Purpose**: Connect to the FigCraft MCP server, initialize `design/printonomi-increment1.figcraft`, and create the 3 Variable Collections, typography styles, and 7 reusable Auto-Layout component sets defined in `contracts/figcraft-ui-spec.md`.

- [X] T001 Verify active FigCraft MCP server tools, create `design/` directory, and initialize `design/printonomi-increment1.figcraft` with 4 structured pages (`00 • Design System & Components`, `01 • Web UI — PC Desktop (1440×900)`, `02 • Web UI — Mobile Smartphone (390×844)`, `03 • Kiosk POS — Provisional Laptop Widescreen (1366×768)`)
- [X] T002 Create FigCraft Variable Collections `01-Primitives` (Slate/Blue/Emerald/Amber/Rose + `4/8px` spacing + radii), `02-Semantic-Surface` (`Web-Light` and `Kiosk-POS-Dark` modes), and `03-Kiosk-Calibration` (`Laptop-Provisional` `1366x768`, `Future-LCD-10in` `1280x800`, and `Future-LCD-7in` `1024x600` modes) in `design/printonomi-increment1.figcraft`
- [X] T003 Define FigCraft text styles (`Inter` UI/heading hierarchy and `JetBrains Mono` tabular numeric styles for `Queue ID`s, masked PIN slots, PHP prices, and timers) and Phosphor-compatible vector icon primitives on Page `00 • Design System & Components` in `design/printonomi-increment1.figcraft`
- [X] T004 Build the 7 reusable Auto-Layout Component Sets (`StatusPill`, `Button` Web `48h` & POS `60h`, `PageThumbCard` B&W/Color/Excluded, `QueueItemRow`, `PickupBadgeCard`, `PosPinKey` + `PinMaskedSlot`, and `PriceSummaryCard` Desktop/Mobile) bound to semantic variables on Page `00 • Design System & Components` in `design/printonomi-increment1.figcraft`

---

## Phase 2: User Story 1 - Complete Visual UI Design & Sign-Off in FigCraft (Priority: P1) 🎯 DESIGN GATE

**Goal**: Author all 16 screen frames across PC Desktop Web, Mobile Web, and Provisional Laptop Widescreen Kiosk POS in FigCraft, audit accessibility/privacy/responsive variable modes, and obtain user sign-off before coding.

**Independent Test**: Open `design/printonomi-increment1.figcraft` in FigCraft, inspect Pages `00`–`03`, toggle `03-Kiosk-Calibration` between `Laptop-Provisional` and `Future-LCD-10in`/`7in`, and confirm zero contrast, touch-target, overflow, or Kiosk privacy issues.

### Implementation for User Story 1 (FigCraft MCP)

- [X] T005 [P] [US1] Generate the 5 PC Desktop Website frames (`1440x900`, `Web-Light` mode: `PC-01` Upload + RA 10173 Studio, `PC-02` 2-Pane 6-Page PDF Grid + Sticky Price Sidebar, `PC-03` Checkout + Two-Code Ticket Modal, `PC-04` 2-Column Live Job Tracker, `PC-05` Widescreen Operator Portal) on Page `01 • Web UI — PC Desktop (1440×900)` in `design/printonomi-increment1.figcraft`
- [X] T006 [P] [US1] Generate the 5 Mobile Smartphone Website frames (`390x844`, `Web-Light` mode: `MOB-01` Mobile Upload + RA 10173, `MOB-02` Stacked Settings + 2-Col Thumbnails + Sticky Bottom Price Bar, `MOB-03` Checkout + Screenshot PIN Ticket, `MOB-04` Mobile Live Tracker, `MOB-05` Mobile Operator Quick Settings) on Page `02 • Web UI — Mobile Smartphone (390×844)` in `design/printonomi-increment1.figcraft`
- [X] T007 [P] [US1] Generate the 6 Kiosk POS Touchscreen frames (`1366x768`, `Kiosk-POS-Dark` + `Laptop-Provisional` modes: `POS-01` Idle Split Queue & Pick-Up Board, `POS-02` Local Wi-Fi & Upload QR Modal, `POS-03` 31-Key Masked Alphanumeric PIN Pad + 60s Lockout State, `POS-04` Active 60s Coin Session, `POS-05` Excess Coin Credit Resolution, `POS-06` Paper Jam / Out of Paper / Offline Alerts) on Page `03 • Kiosk POS — Provisional Laptop Widescreen (1366×768)` in `design/printonomi-increment1.figcraft`
- [X] T008 [US1] Run programmatic FigCraft MCP audit across all 16 frames verifying `>= 4.5:1` text contrast, `>= 48x48px` mobile & `>= 56x56px` POS touch targets, zero filenames/`Job PIN`s on `POS-01`..`POS-06`, exact 31 non-ambiguous character keys (`0, O, 1, I, L` excluded) on `POS-03`, zero frame clipping across `Laptop-Provisional`/`Future-LCD` modes, and save `design/printonomi-increment1.figcraft`
- [ ] T009 [US1] **MANDATORY HUMAN APPROVAL GATE**: Present summary of completed FigCraft pages/frames to the user and **STOP EXECUTION** until the user inspects `design/printonomi-increment1.figcraft` and explicitly approves proceeding to Stage B code implementation

**Checkpoint (END OF STAGE A)**: **DO NOT PROCEED TO PHASE 3 (`T010`+) UNTIL USER APPROVES `T009`.**

---

## Phase 3: Stage B Setup — Monorepo Code Scaffolding & Approved Token Export

**Purpose**: Translate the user-approved FigCraft variables 1:1 into `shared/design-tokens.css` and initialize `/shared`, `/backend`, `/web-ui`, and `/kiosk-ui`.

- [ ] T010 Update `.gitignore` to ignore `backend/.venv/`, `backend/data/`, `__pycache__/`, `.pytest_cache/`, and frontend build caches while keeping `design/*.figcraft` tracked in `.gitignore`
- [ ] T011 [P] Export approved FigCraft `01-Primitives`, `02-Semantic-Surface`, and `03-Kiosk-Calibration` variables into three-layer CSS custom properties (`shared/design-tokens.css`)
- [ ] T012 [P] Create shared TypeScript DTOs, `JobStatus`/`MachineStatus` union types, 31-character unambiguous PIN alphabet constant (`23456789ABCDEFGHJKMNPQRSTUVWXYZ`), and price calculation types in `shared/contracts/types.ts`
- [ ] T013 [P] Initialize Python backend package manifest (`fastapi`, `uvicorn[standard]`, `python-multipart`, `pydantic`, `pypdf`, `pytest`, `httpx`) in `backend/requirements.txt` and `backend/app/__init__.py`
- [ ] T014 [P] Scaffold `/web-ui` Vite + React 19 + TypeScript + Tailwind CSS v4 project with offline `@fontsource/inter`, `@fontsource/jetbrains-mono`, `@phosphor-icons/react`, `react-router-dom`, `pdfjs-dist`, and `vitest` in `web-ui/package.json`, `web-ui/vite.config.ts`, and `web-ui/index.html`
- [ ] T015 [P] Scaffold `/kiosk-ui` Vite + React 19 + TypeScript + Tailwind CSS v4 project with offline `@fontsource/inter`, `@fontsource/jetbrains-mono`, and `@phosphor-icons/react` in `kiosk-ui/package.json`, `kiosk-ui/vite.config.ts`, and `kiosk-ui/index.html`

---

## Phase 4: Foundational Backend (Authoritative FastAPI + SQLite WAL Core)

**Purpose**: Core backend persistence, pricing/PIN engines, loopback security boundary, hardware simulator interface, and WebSocket hub required before UI stories connect.

- [ ] T016 Create environment configuration (`PRINTONOMI_ENV`, SQLite path `backend/data/printonomi.db`, static dist mounts, loopback hosts) in `backend/app/config.py`
- [ ] T017 Implement SQLite WAL connection manager and schema initializer enforcing singleton `system_settings` (`id = 1`, `bw_price_per_page` `0.50..500.00` default `2.00`, `color_price_per_page` `0.50..500.00` default `5.00`, `supports_color IN (0, 1)` default `1`, `max_upload_mb BETWEEN 1 AND 100` default `25`, `pickup_timeout_minutes BETWEEN 5 AND 240` default `30`), `jobs` (`queue_id` `^Q-\d{3,4}$`, `job_pin` `^[2-9A-HJ-KM-NP-Z]{6}$`, disjoint page sets, `copies BETWEEN 1 AND 99`, `status` enum), and `kiosk_runtime_state` in `backend/app/db/database.py`
- [ ] T018 [P] Implement authoritative disjoint page-set validation (`set(bw_pages) & set(color_pages) == empty`, `1 <= p <= total_pdf_pages`, monochrome `supports_color == 0` check) and pricing formula `((len(bw_pages) * unit_bw_price) + (len(color_pages) * unit_color_price)) * copies` in `backend/app/core/pricing.py`
- [ ] T019 [P] Implement sequential `Queue ID` generator (`Q-101`+), cryptographic 6-character `Job PIN` generator (`23456789ABCDEFGHJKMNPQRSTUVWXYZ` excluding `0, O, 1, I, L`), `Queue ID` format rejection, and 5-attempt / 60-second lockout guard in `backend/app/core/identifiers.py`
- [ ] T020 [P] Implement server-side PDF validator checking `%PDF-` magic bytes, `size_bytes <= max_upload_mb * 1024 * 1024`, and readable page count (`1..1000`) via `pypdf` without retaining uploaded bytes on disk in `backend/app/core/pdf_validator.py`
- [ ] T021 [P] Define abstract `PrinterAdapter` and `CoinSensorAdapter` interfaces in `backend/app/hardware/base.py` and implement Increment 1 local PC `SimHardwareAdapter` in `backend/app/hardware/simulator.py`
- [ ] T022 Implement data access repository with strict public queue sanitization (stripping `filename_redacted` and `job_pin` from all public/kiosk queries and ordering paid `'queued'` jobs by `paid_at ASC, created_at ASC`) in `backend/app/db/repository.py`
- [ ] T023 Implement WebSocket live state broadcaster (`WS /ws/live` emitting `state_snapshot`, `config_updated`, `queue_updated`, `coin_pulse`, and `machine_status_changed`) in `backend/app/api/ws.py`
- [ ] T024 Assemble FastAPI entrypoint with CORS, loopback guard middleware restricting `/kiosk` and `/api/kiosk/*` to `127.0.0.1`/`::1`, router registration, and optional static SPA serving in `backend/app/main.py` and `backend/app/api/public.py` (`GET /api/health`, `GET /api/config`)

**Checkpoint**: Backend boots on `http://127.0.0.1:8000`, initializes `printonomi.db` in WAL mode, and serves `/api/health`, `/api/config`, and `/ws/live`.

---

## Phase 5: User Story 2 - Upload PDF & Configure Print Settings on PC or Mobile (Priority: P2)

**Goal**: Implement the approved `PC-01`/`PC-02` (2-pane Studio) and `MOB-01`/`MOB-02` (stacked + sticky bottom bar) FigCraft frames in `/web-ui` with RA 10173 notice, offline `pdf.js` page counting/thumbnails, per-page B&W vs. Color selection, and live pricing.

**Independent Test**: Load `web-ui` at `1280x800` (PC) and `375x812` (Mobile), verify visual match to FigCraft frames, test non-PDF/oversized rejection, load a multi-page PDF, configure custom page ranges + per-page B&W/Color + copies, and confirm instant accurate pricing.

### Implementation for User Story 2

- [ ] T025 [P] [US2] Add `POST /api/jobs/validate-pdf` endpoint to `backend/app/api/public.py`
- [ ] T026 [P] [US2] Implement page-range parser (`"All"` or `"1-5, 8"`), overlap deduplicator, out-of-bounds validator, and per-page B&W/Color assignment state helper in `web-ui/src/lib/pageRange.ts`
- [ ] T027 [P] [US2] Implement offline-bundled `pdfjs-dist` Web Worker setup, PDF page counter, and lazy `IntersectionObserver` page thumbnail renderer in `web-ui/src/lib/pdfParser.ts`
- [ ] T028 [P] [US2] Implement REST + `/ws/live` client hook fetching live `SystemSettings` and machine status in `web-ui/src/lib/apiClient.ts`
- [ ] T029 [P] [US2] Build `PrivacyNoticeCard` and `FileUploadZone` matching `PC-01` and `MOB-01` FigCraft frames in `web-ui/src/components/PrivacyNoticeCard.tsx` and `web-ui/src/components/FileUploadZone.tsx`
- [ ] T030 [P] [US2] Build interactive `PagePreviewGrid` matching `PC-02` (`3-4` col studio grid) and `MOB-02` (`2` col mobile grid) with grayscale/color filter and one-tap B&W/Color toggle in `web-ui/src/components/PagePreviewGrid.tsx`
- [ ] T031 [US2] Build `PrintSettingsPanel` (`All` vs. custom range input, `All B&W` / `All Color` / `Custom Per-Page` presets respecting `supports_color`, and `48x48px` `-`/`+` copies stepper `1..99`) in `web-ui/src/components/PrintSettingsPanel.tsx`
- [ ] T032 [US2] Build adaptive `PriceSummaryBar` (sticky right card on PC `lg:` / sticky bottom bar on Mobile) matching `PC-02` & `MOB-02` in `web-ui/src/components/PriceSummaryBar.tsx`
- [ ] T033 [US2] Assemble `PrintStudioPage` and responsive shell in `web-ui/src/pages/PrintStudioPage.tsx`, `web-ui/src/App.tsx`, and `web-ui/src/main.tsx`

---

## Phase 6: User Story 3 - Kiosk Touchscreen Public Queue, Pick-Up Board & Masked PIN Entry (Priority: P3)

**Goal**: Implement the approved `POS-01`, `POS-02`, and `POS-03` FigCraft frames in `/kiosk-ui` (`h-dvh overflow-hidden` widescreen parameterized via `--kiosk-*` tokens) with sanitized `Queue ID` lists and the 31-key masked alphanumeric PIN pad.

**Independent Test**: Open `kiosk-ui` in `F11` full-screen on a laptop (`1280x720`–`1920x1080`), confirm visual match to `POS-01`..`POS-03` with zero scrollbars and zero exposed filenames/`Job PIN`s, test `Q-104` rejection, and confirm 5 invalid PINs trigger the 60-second lockout.

### Implementation for User Story 3

- [ ] T034 [P] [US3] Implement `GET /api/queue/public` in `backend/app/api/public.py` and loopback-guarded `POST /api/kiosk/verify-pin` (enforcing `Queue ID` rejection and 5-attempt / 60-second `pin_locked_until` rate limit) in `backend/app/api/kiosk.py`
- [ ] T035 [P] [US3] Implement Kiosk touch lockdown utilities and loopback REST/WS state client in `kiosk-ui/src/lib/kioskLockdown.ts` and `kiosk-ui/src/lib/kioskClient.ts`
- [ ] T036 [P] [US3] Build `StatusBanner` (including `POS-02` Local Wi-Fi & Upload QR modal) in `kiosk-ui/src/components/StatusBanner.tsx`
- [ ] T037 [P] [US3] Build sanitized `QueueBoard` and `PickupBoard` matching `POS-01` in `kiosk-ui/src/components/QueueBoard.tsx` and `kiosk-ui/src/components/PickupBoard.tsx`
- [ ] T038 [US3] Build 31-key non-ambiguous `AlphaNumPinPad` (`2-9`, `A-Z` minus `O, I, L`, `>= 56x56px` keys, 6 masked `•` slots, `Queue ID` rejection, and 60s lockout countdown) matching `POS-03` in `kiosk-ui/src/components/AlphaNumPinPad.tsx`
- [ ] T039 [US3] Assemble `IdleSplitPosView` (`h-dvh w-screen overflow-hidden` fluid widescreen split grid driven by `--kiosk-*` variables) in `kiosk-ui/src/views/IdleSplitPosView.tsx`, `kiosk-ui/src/App.tsx`, and `kiosk-ui/src/main.tsx`

---

## Phase 7: User Story 4 - Interactive Kiosk Coin Session, Excess Credit & Maintenance Alert Previews (Priority: P4)

**Goal**: Implement the approved `POS-04`, `POS-05`, and `POS-06` FigCraft frames in `/kiosk-ui` plus the collapsible dev-mode simulator bar for live Increment 1 panel demonstrations.

**Independent Test**: Enter a valid staged `Job PIN` on the Kiosk, simulate coin insertions via `DevSimulatorBar` past the job price, verify excess-credit actions, and toggle `Paper Jam`, `Out of Paper`, and `Offline Coin-Only` alerts.

### Implementation for User Story 4

- [ ] T040 [P] [US4] Implement `POST /api/kiosk/coin-session/{action}` (`cancel`, `apply-excess-credit`, `log-excess-refund`) in `backend/app/api/kiosk.py` and development-only `POST /api/dev/simulate` in `backend/app/api/dev_sim.py`
- [ ] T041 [P] [US4] Build `CoinPaymentView` matching `POS-04` in `kiosk-ui/src/views/CoinPaymentView.tsx`
- [ ] T042 [P] [US4] Build `ExcessCreditView` matching `POS-05` in `kiosk-ui/src/views/ExcessCreditView.tsx`
- [ ] T043 [P] [US4] Build `MaintenanceAlertBanner` matching `POS-06` and collapsible dev-only `DevSimulatorBar` in `kiosk-ui/src/views/MaintenanceAlertBanner.tsx` and `kiosk-ui/src/components/DevSimulatorBar.tsx`
- [ ] T044 [US4] Wire POS session state transitions and real-time `/ws/live` coin/fault updates in `kiosk-ui/src/App.tsx`

---

## Phase 8: User Story 5 - Checkout/Tracker Preview & Operator Live Pricing Configuration (Priority: P5)

**Goal**: Implement the approved `PC-03`..`PC-05` and `MOB-03`..`MOB-05` FigCraft frames connecting Checkout Ticket issuance, Live Job Tracker, and Operator live rate/`supports_color` configuration.

**Independent Test**: Stage a configured PDF from `web-ui`, receive a `Queue ID` + `6-char Job PIN` ticket, advance/pay it from `kiosk-ui` while watching `JobTrackerPage` update live, and change rates/`supports_color` in `OperatorPage` to verify live sync.

### Implementation for User Story 5

- [ ] T045 [P] [US5] Implement `POST /api/jobs/stage-preview`, `GET /api/jobs/by-pin/{job_pin}`, and `POST /api/jobs/{job_pin}/action` in `backend/app/api/public.py`, plus `PUT /api/config` in `backend/app/api/operator.py`
- [ ] T046 [P] [US5] Implement browser `IndexedDB` client-side PDF staging utility in `web-ui/src/lib/indexedDbStaging.ts`
- [ ] T047 [P] [US5] Build `CheckoutPreviewPage` matching `PC-03` and `MOB-03` in `web-ui/src/pages/CheckoutPreviewPage.tsx`
- [ ] T048 [P] [US5] Build adaptive `JobTrackerPage` matching `PC-04` and `MOB-04` in `web-ui/src/pages/JobTrackerPage.tsx`
- [ ] T049 [US5] Build adaptive `OperatorPage` matching `PC-05` and `MOB-05` in `web-ui/src/pages/OperatorPage.tsx` and connect routes in `web-ui/src/App.tsx`

---

## Phase 9: Polish, Automated Tests & Panel Readiness

**Purpose**: Verify pricing/PIN/API invariants with automated tests, confirm 100% offline self-sufficiency, and validate static FastAPI bundle serving.

- [ ] T050 [P] Add backend unit and contract tests (`test_pricing_and_pins.py`, `test_api_contracts.py`) in `backend/tests/`
- [ ] T051 [P] Add frontend unit tests for `pageRange.ts` in `web-ui/tests/pageRange.test.ts`
- [ ] T052 Verify production static build integration (`npm run build` in `web-ui` and `kiosk-ui` served by FastAPI on `http://127.0.0.1:8000/` and `http://127.0.0.1:8000/kiosk`), zero external network requests offline, and zero overflow scrollbars on laptop widescreen per `specs/001-increment1-web-kiosk-ui/quickstart.md`

---

## Dependencies & Execution Order

1. **Stage A — FigCraft UI Blueprint (`Phase 1` -> `Phase 2 / US1`, `T001`–`T008`)**: Runs as soon as FigCraft MCP is connected; `T005`, `T006`, and `T007` can build the PC, Mobile, and Kiosk POS pages in parallel once `T001`–`T004` components/variables exist.
2. **HARD STOP GATE (`T009`)**: Execution halts for user visual inspection and approval in FigCraft.
3. **Stage B — Code Implementation (`Phase 3` -> `Phase 4` -> `Phase 5..8` -> `Phase 9`, `T010`–`T052`)**: Unlocks after `T009` sign-off; `US2` (`/web-ui`) and `US3` (`/kiosk-ui`) can proceed in parallel once Phase 4 backend foundation is ready.
