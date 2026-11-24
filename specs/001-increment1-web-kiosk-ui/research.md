# Phase 0 Research & Technical Decisions: Increment 1

**Feature**: `001-increment1-web-kiosk-ui`
**Date**: 2026-11-24

## 1. Authoritative Server Framework (Local PC Now -> Raspberry Pi 4B in Increment 2)

- **Decision**: Python 3.12+ with **FastAPI** + **Uvicorn** (`uvicorn[standard]`, `python-multipart`, `pydantic`).
- **Rationale**:
  - Pre-installed Python ecosystem on Raspberry Pi OS (Debian Bookworm) with ~50 MB idle RAM footprint, leaving ample memory on a Pi 4B for CUPS/Ghostscript rasterization and Chromium `--kiosk`.
  - Native first-class integration for Increment 2–4 hardware modules: `lp`/`lpstat`/`pycups` for CUPS printer control, `pyserial` for ESP32 coin/break-beam UART events, `pypdf` for server-side PDF verification, and `fpdf2` for sub-15ms `Queue ID` cover-page PDF generation.
  - Built-in async WebSockets (`fastapi.WebSocket`) push instant rate changes, queue transitions, simulated coin pulses, and printer alerts to both `/web-ui` and `/kiosk-ui` without needing Redis.
  - Verified `Python 3.14.7` is already installed on the local Windows development PC.
- **Alternatives considered**:
  - *Next.js*: Explicitly excluded by user and Constitution Principle I—SSR Node runtime wastes RAM on Raspberry Pi and complicates standalone offline captive-portal hosting.
  - *Flask*: Viable and listed in proposal, but lacks native async WebSockets and automatic Pydantic request/response schema validation out of the box.
  - *Node.js (Fastify)*: Fast, but Python provides simpler native Linux CUPS and serial hardware tooling for CpE capstone integration in Increments 2–4.

## 2. Embedded Database Engine

- **Decision**: **SQLite 3** configured with `PRAGMA journal_mode=WAL;`, `PRAGMA synchronous=NORMAL;`, and `PRAGMA foreign_keys=ON;` via Python's built-in `sqlite3` module.
- **Rationale**: Zero separate DB server process (saves ~350 MB RAM vs. MySQL/MariaDB on Raspberry Pi), single-file atomic persistence, concurrent read access for Web + Kiosk polling/WS broadcasts, and zero C-compiler setup friction on Windows 11 during Increment 1.
- **Alternatives considered**:
  - *MySQL / MariaDB*: Excessive background daemon memory and SD-card write amplification for a single-kiosk standalone system.

## 3. Kiosk POS Touchscreen & Customer Web UI Tech Stack

- **Decision**: Two separate **Vite + React 19 + TypeScript + Tailwind CSS v4** single-page applications (`/web-ui` and `/kiosk-ui`) importing shared CSS tokens and TypeScript contracts from `/shared`. In production on the Pi, FastAPI serves built static bundles (`/` and `/kiosk`), and `/kiosk-ui` runs inside Raspberry Pi OS's hardware-accelerated **Chromium Kiosk Mode** (`chromium-browser --kiosk --incognito http://127.0.0.1:8000/kiosk`).
- **Rationale**:
  - Matches the Title Proposal Objective 2 specification verbatim (*"Raspberry Pi with 7–10″ touchscreen running the kiosk interface as a full-screen web page"*).
  - Unifies team skillsets across mobile web, PC desktop web, and Kiosk POS without introducing Electron (~500 MB duplicate Chromium RAM overhead) or desktop GUI toolkits (Tkinter/PyQt) with poor touch ergonomics.
  - Keeping `/web-ui` and `/kiosk-ui` in separate Vite app folders preserves the clean separation in `increment_1_folder_ui_architecture_plan.md` and guarantees Kiosk bundle code is isolated and loopback-guarded.
- **Alternatives considered**:
  - *Electron / Tauri*: Unnecessary binary weight and memory overhead on Raspberry Pi ARM64 when OS Chromium `--kiosk` is pre-installed.
  - *PyQt / Tkinter*: Separate language/styling system violating unified design tokens and rapid responsive prototyping.

## 4. Client-Side PDF Parsing & Thumbnail Rendering

- **Decision**: **`pdfjs-dist`** (`PDF.js`) configured with a locally bundled Vite Web Worker (`new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)`), rendering page thumbnails lazily via `IntersectionObserver` onto `<canvas>` elements with CSS grayscale simulation for pages assigned to B&W.
- **Rationale**: Extracts exact page counts in `<300ms` for typical student documents entirely in browser memory before any upload (satisfying Proposal Objective 1), works 100% offline over the Kiosk local Wi-Fi hotspot without CDN worker scripts, and prevents mobile browser tab OOM crashes on large 50+ page PDFs via lazy viewport rendering.
- **Alternatives considered**:
  - *Server-side thumbnail rendering*: Wastes Raspberry Pi CPU/SD writes and violates the online client-side staging requirement where unpaid online PDFs remain on the customer's device.

## 5. Offline-Bundled Typography, Icons & Three-Layer Design Tokens

- **Decision**:
  - **Tokens**: `shared/design-tokens.css` defining Primitive (`--palette-*`, `--space-*`), Semantic (`--surface-*`, `--text-*`, `--status-*`), and Component/Kiosk (`--kiosk-*`) CSS custom properties imported into Tailwind CSS v4 (`@import "tailwindcss";`).
  - **Fonts**: Local npm packages `@fontsource/inter` (UI/headings) and `@fontsource/jetbrains-mono` (prices, `Queue ID`s, masked PIN slots, `60s` timers with `font-variant-numeric: tabular-nums`).
  - **Icons**: `@phosphor-icons/react` (vector SVG components, zero emojis).
- **Rationale**: Offline walk-in users connected to the Pi's captive-portal Wi-Fi have no internet access; Google Fonts `<link>` tags or icon CDNs would fail or stall page rendering on Android/iOS captive portals.
- **Alternatives considered**:
  - *System fonts only*: Inconsistent numeric widths across Windows, Android, iOS, and Linux Chromium; `JetBrains Mono` guarantees jitter-free POS counters.

## 6. Adaptive Web Layout (PC + Mobile) & Provisional Kiosk Widescreen Calibration

- **Decision**:
  - **`/web-ui`**: Mobile-first base (`<768px`) with stacked cards and a sticky bottom `PriceSummaryBar`; Desktop Studio layout (`lg: >=1024px`, `max-w-7xl`) with top horizontal navigation, a 65% left drag-and-drop / `3-4` column page-preview gallery, and a 35% sticky right configuration & itemized checkout card.
  - **`/kiosk-ui`**: Full-viewport locked landscape grid (`h-dvh w-screen overflow-hidden select-none`) targeting standard laptop widescreen (`1280x720`–`1920x1080`) for Increment 1 via `--kiosk-header-h`, `--kiosk-key-min-h`, `--kiosk-split-left`, `--kiosk-split-right`, and `clamp()` font tokens so recalibrating to a 7" (`1024x600` / `800x480`) or 10" (`1280x800`) LCD in Increment 2 requires editing only token variables.
- **Rationale**: Directly addresses remote users uploading from laptops as well as phones, and accommodates the unpurchased physical LCD without throwaway UI code.
- **Alternatives considered**:
  - *Fixed `800x480` pixel box centered on laptop*: Wastes laptop demonstration visibility and looks unfinished during Increment 1 checking.

## 7. Design-First Workflow via FigCraft MCP (Pre-Code UI Sign-Off Gate)

- **Decision**: Drive **FigCraft** (local open-source Rust interface design canvas) programmatically via the **FigCraft MCP Server** before writing any frontend or backend source code, persisting the design file at `design/printonomi-increment1.figcraft` and pausing at a mandatory **Human Sign-Off Gate** (`US1`).
- **Rationale**:
  - FigCraft runs 100% locally and exposes frames, auto-layout, variables/modes, components/variants, vector icons, and layout/compliance inspection over MCP.
  - Authoring the **Variable Collections** (`Primitives`, `Semantic Theme`, and `Kiosk Calibration` modes for `Laptop 1366x768` vs. future `10in 1280x800` and `7in 1024x600`) and all **16 UI frames** in FigCraft first lets the proponents see, critique, and tweak both the PC/Mobile Website and the Kiosk POS layout visually before a single line of React/Tailwind is written.
  - Once approved, FigCraft Variables export/map 1:1 into `shared/design-tokens.css`, guaranteeing zero visual drift between design and code.
- **Alternatives considered**:
  - *Coding React components directly without visual mockups*: Higher risk of layout churn across three distinct viewports (PC Studio, Mobile, Kiosk POS).
  - *Cloud-only Figma*: Requires cloud accounts/plugins and lacks FigCraft's native local 400+ command MCP control channel.

