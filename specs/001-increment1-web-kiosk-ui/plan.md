# Implementation Plan: Increment 1 — Design-First UI Blueprint, Adaptive Web App, Kiosk POS Interface & Local Core Foundation

**Branch**: `001-increment1-web-kiosk-ui` | **Date**: 2026-11-24 | **Spec**: [spec.md](file:///C:/Users/Ivan/Documents/GitHub/Printonomi/specs/001-increment1-web-kiosk-ui/spec.md)

**Input**: Feature specification from `/specs/001-increment1-web-kiosk-ui/spec.md`

## Summary

Execute Printonomi Increment 1 (40%) in **two gated stages**:
1. **Stage A — FigCraft MCP Design-First Gate (`US1` — Mandatory Pre-Code Sign-Off)**: Programmatically build the complete Printonomi design system (3-layer Variables including `Web-Light`, `Kiosk-POS-Dark`, and `Kiosk-Calibration` modes for provisional laptop widescreen vs. future 7"–10" LCDs), reusable Auto-Layout components, and **all 16 UI frames** across PC Desktop Website (`1440x900`), Mobile Smartphone (`390x844`), and Kiosk POS (`1366x768`) inside **FigCraft** (`design/printonomi-increment1.figcraft`) via the FigCraft MCP server. **Pause execution for user review and approval in FigCraft.**
2. **Stage B — Local PC Monorepo Implementation (`US2`–`US5`)**: Once the FigCraft designs are approved, export the exact token variables to `shared/design-tokens.css` and implement `/backend` (Python FastAPI + SQLite WAL + simulator), `/web-ui` (adaptive PC 2-pane studio + Mobile stacked flow with offline `pdf.js` and dynamic pricing), and `/kiosk-ui` (loopback-guarded full-screen widescreen POS interface).

## Technical Context

**UI Design & Prototyping Toolchain (Stage A)**: **FigCraft** local Rust design application connected via **FigCraft MCP Server**, saving source designs to `design/printonomi-increment1.figcraft`

**Language/Version (Stage B)**: Python 3.12+ (verified `Python 3.14.7` locally) for `/backend`; TypeScript 5.x (Node 20+ build toolchain) for `/web-ui` and `/kiosk-ui`

**Primary Dependencies**:
- `/backend`: `fastapi`, `uvicorn[standard]`, `python-multipart`, `pydantic`, `pypdf`
- `/web-ui` & `/kiosk-ui`: `react@19`, `react-dom@19`, `react-router-dom` (in `web-ui`), `vite`, `tailwindcss@4`, `@tailwindcss/vite`, `@phosphor-icons/react`, `@fontsource/inter`, `@fontsource/jetbrains-mono`, `pdfjs-dist` (in `web-ui`)

**Storage**: SQLite 3 in WAL mode (`backend/data/printonomi.db`) via Python standard library `sqlite3`

**Testing**: Automated FigCraft MCP compliance/layout audit (Stage A); `pytest` + `httpx` (`TestClient`) for backend pricing, PIN generation/lockout, loopback guard, and PDF validation + `vitest` for frontend page-range & pricing math utilities (Stage B)

**Target Platform**: Local Windows/Linux PC for Increment 1 checking; Raspberry Pi 4B (Raspberry Pi OS Bookworm + Chromium `--kiosk` + CUPS) for Increment 2+

**Project Type**: Design-gated multi-surface local-first web & POS kiosk monorepo (`design` + `shared` + `backend` + `web-ui` + `kiosk-ui`)

**Performance Goals**: `<300ms` client-side PDF page count & initial thumbnail render for typical 1–20 page PDFs; `<50ms` local API/WebSocket state broadcast; `60fps` POS touch feedback (`<80ms` visual press response); `<65 MB` backend idle RAM

**Constraints**: Mandatory **FigCraft UI approval gate** before coding; 100% offline-capable runtime (zero CDN fonts, icons, or worker scripts; zero Next.js/SSR); strict loopback isolation (`127.0.0.1` / `::1`) on `/kiosk` and `/api/kiosk/*`; zero filenames or `Job PIN`s exposed on Kiosk surfaces; provisional laptop widescreen (`1280x720`–`1920x1080`) Kiosk layout parameterized via FigCraft variables and `--kiosk-*` CSS tokens for future 7"–10" LCD recalibration

**Scale/Scope**: `4` FigCraft pages (`7` component sets + `16` screen frames), `~12` implemented views/modals across both web apps, `9` REST/WS endpoints, `3` SQLite tables

## Constitution Check

*GATE: Verified against Printonomi Constitution `v1.1.0` prior to Phase 0 and after Phase 1 design.*

| Principle | Pre-Research Gate | Post-Design Check | Evidence in Design Artifacts |
| :--- | :--- | :--- | :--- |
| **I. Standalone Pi Authority & Offline-First** | PASS | PASS | FastAPI + SQLite single controller; static Vite builds; bundled `@fontsource` fonts, `@phosphor-icons/react`, and local `pdf.worker.min.mjs`; no Next.js/CDN. |
| **II. Two-Code Privacy & RA 10173 Protection** | PASS | PASS | Enforced in both `contracts/figcraft-ui-spec.md` (`POS-01`..`POS-06`) and `GET /api/queue/public`; 31-char unambiguous PIN alphabet; 5-try / 60s lockout; RA 10173 notice on `PC-01` & `MOB-01`. |
| **III. Paid-Only Queue Admission & Staging** | PASS | PASS | `unpaid_staged` jobs excluded from `QueueBoard` & `PickupBoard`; FIFO ordered by `paid_at`; browser `IndexedDB` staging helper prepared. |
| **IV. Monorepo Separation & Hardware Abstraction** | PASS | PASS | Distinct `/design`, `/shared`, `/backend`, `/web-ui`, `/kiosk-ui`; `SimHardwareAdapter` cleanly swappable for CUPS + `pyserial` in Increment 2/3. |
| **V. Design-First FigCraft Gate, Shared Tokens & Provisional Kiosk Calibration** | PASS | PASS | Phase 1–2 (`T001`–`T009`) builds all 16 frames in FigCraft via MCP with an explicit **STOP FOR APPROVAL** gate (`T009`) before Phase 3 code tasks; `03-Kiosk-Calibration` variable modes map directly to `--kiosk-*` CSS tokens. |

## Project Structure

### Documentation (this feature)

```text
specs/001-increment1-web-kiosk-ui/
├── spec.md                     # Feature specification (/speckit-specify)
├── checklists/
│   └── requirements.md         # Validated spec quality checklist
├── plan.md                     # This implementation plan (/speckit-plan)
├── research.md                 # Phase 0 architecture, library & FigCraft MCP decisions
├── data-model.md               # Phase 1 SQLite WAL schema & state invariants
├── quickstart.md               # Phase 1 FigCraft review + runnable local PC walkthrough
├── contracts/
│   ├── figcraft-ui-spec.md     # Phase 1 FigCraft variables, components & 16-frame UI contract
│   └── api-and-ws.md           # Phase 1 REST, WebSocket & loopback contracts
└── tasks.md                    # Phase 2 gated task list (Stage A FigCraft -> Gate -> Stage B Code)
```

### Design & Source Code (repository root)

```text
design/
└── printonomi-increment1.figcraft  # Stage A: Authoritative FigCraft UI file (4 pages, 16 frames, 3 variable collections)

shared/
├── design-tokens.css               # Stage B: 1:1 export of approved FigCraft variables (Primitive, Semantic, --kiosk-*)
└── contracts/
    └── types.ts                    # Shared TypeScript DTOs, JobStatus enums, PIN alphabet & pricing helpers

backend/
├── app/
│   ├── main.py                     # FastAPI entrypoint, loopback guard middleware, static SPA mounts & WS hub
│   ├── config.py                   # Environment settings (PRINTONOMI_ENV, DB path, static build paths)
│   ├── db/
│   │   ├── database.py             # SQLite WAL connection helper & schema initializer
│   │   └── repository.py           # Settings, Jobs (public vs private projections) & Kiosk runtime queries
│   ├── core/
│   │   ├── pricing.py              # Authoritative disjoint-page validation & total price formula
│   │   ├── identifiers.py          # Queue ID sequence & 6-char unambiguous Job PIN generator + lockout logic
│   │   └── pdf_validator.py        # %PDF- magic header, max MB size & pypdf page-count verifier
│   ├── hardware/
│   │   ├── base.py                 # Abstract PrinterAdapter & CoinSensorAdapter interfaces
│   │   └── simulator.py            # Increment 1 PC mock adapter for coin pulses, sheet counts & fault states
│   └── api/
│       ├── public.py               # /api/health, /api/config, /api/jobs/*, /api/queue/public
│       ├── kiosk.py                # Loopback-protected /api/kiosk/verify-pin & coin-session routes
│       ├── operator.py             # PUT /api/config & operator overview endpoints
│       ├── dev_sim.py              # /api/dev/simulate endpoints (active when PRINTONOMI_ENV=development)
│       └── ws.py                   # WS /ws/live real-time state broadcaster
├── tests/
│   ├── test_pricing_and_pins.py
│   └── test_api_contracts.py
└── requirements.txt

web-ui/
├── index.html
├── package.json
├── vite.config.ts
├── src/
│   ├── main.tsx                    # Imports @fontsource fonts, shared/design-tokens.css & Tailwind v4
│   ├── App.tsx                     # Adaptive Desktop Navbar + Mobile shell & routes
│   ├── lib/
│   │   ├── pdfParser.ts            # Offline-bundled pdf.js worker, page counter & lazy thumbnail renderer
│   │   ├── pageRange.ts            # Range parser ("1-5, 8"), deduplicator & B&W/Color page set manager
│   │   ├── apiClient.ts            # REST + WS live state hook
│   │   └── indexedDbStaging.ts     # Browser IndexedDB PDF staging utility
│   ├── components/
│   │   ├── PrivacyNoticeCard.tsx
│   │   ├── FileUploadZone.tsx
│   │   ├── PagePreviewGrid.tsx     # Matches PC-02 (3-col studio) & MOB-02 (2-col mobile) FigCraft frames
│   │   ├── PrintSettingsPanel.tsx
│   │   └── PriceSummaryBar.tsx     # Sticky right card on PC / Sticky bottom bar on Mobile
│   └── pages/
│       ├── PrintStudioPage.tsx
│       ├── CheckoutPreviewPage.tsx
│       ├── JobTrackerPage.tsx
│       └── OperatorPage.tsx
└── tests/
    └── pageRange.test.ts

kiosk-ui/
├── index.html
├── package.json
├── vite.config.ts
└── src/
    ├── main.tsx                    # Imports @fontsource fonts, shared/design-tokens.css & kiosk lockdown CSS
    ├── App.tsx                     # Full-screen widescreen POS state machine (h-dvh overflow-hidden)
    ├── lib/
    │   ├── kioskClient.ts
    │   └── kioskLockdown.ts
    ├── components/
    │   ├── StatusBanner.tsx        # Matches POS-01 & POS-02 FigCraft frames
    │   ├── QueueBoard.tsx
    │   ├── PickupBoard.tsx
    │   ├── AlphaNumPinPad.tsx      # Matches POS-03 (31 keys, masked slots, lockout countdown)
    │   └── DevSimulatorBar.tsx
    └── views/
        ├── IdleSplitPosView.tsx
        ├── CoinPaymentView.tsx     # Matches POS-04
        ├── ExcessCreditView.tsx    # Matches POS-05
        └── MaintenanceAlertBanner.tsx # Matches POS-06
```

**Structure Decision**: Added `/design` at the repository root alongside `/shared`, `/backend`, `/web-ui`, and `/kiosk-ui` so the FigCraft file remains version-controlled next to the code generated from it.

## Complexity Tracking

| Element | Why Needed | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| Two-Stage Execution (`FigCraft MCP` -> Gate -> `Code`) | User explicitly requires inspecting and signing off all PC Web, Mobile Web, and Kiosk POS screens in FigCraft before code execution begins. | Jumping straight to React/Tailwind risks building 12+ screens whose visual layout or POS flow the team wants adjusted. |
| Separate `/web-ui` and `/kiosk-ui` Vite apps | Physical kiosk POS has strict loopback security boundaries, dark high-contrast full-screen no-scroll ergonomics, and zero file-upload bloat. | Merging into one SPA risks leaking `/kiosk` routes publicly over the remote tunnel. |
| `hardware/` Adapter Layer in Increment 1 | Allows live panel demonstration of coin pulses, sheet counting, and paper jams on a Windows laptop without physical hardware. | Hardcoding mock state inside React components would require rewriting UIs and API routes in Increment 2 and Increment 3. |
