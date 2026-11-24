<!--
Sync Impact Report
- Version change: 1.0.0 -> 1.1.0
- Modified principles:
  - V. Shared Token-Driven UI & Provisional Kiosk Calibration -> V. Design-First FigCraft Gate, Shared Tokens & Provisional Kiosk Calibration
- Added sections:
  - FigCraft MCP UI sign-off requirement under Incremental Delivery & Spec Kit Workflow
- Removed sections: None
- Templates requiring updates: None
- Deferred TODOs: None
-->
# Printonomi Constitution

## Core Principles

### I. Standalone Raspberry Pi Authority & Offline-First Execution

The Raspberry Pi server inside the kiosk MUST act as the single authoritative web, database, and print-queue controller. Core kiosk operations (local website hosting, coin payment validation, unified queue management, and CUPS printing) MUST function 100% offline without internet access. All frontend fonts, vector icons, stylesheets, and PDF worker scripts MUST be bundled locally at build time; runtime CDN fetches and server-side rendering frameworks (such as Next.js) are strictly prohibited to preserve Raspberry Pi memory and offline reliability.

### II. Two-Code Privacy & RA 10173 Data Protection (NON-NEGOTIABLE)

Every print job MUST issue two distinct identifiers together: a public `Queue ID` (e.g., `Q-104`) and a private, randomized 6-character alphanumeric `Job PIN` excluding look-alike characters (`0`, `O`, `1`, `I`, `L`). Public kiosk displays MUST show ONLY `Queue ID`s and machine statuses—document filenames, page previews, and `Job PIN`s MUST NEVER appear on the kiosk monitor. Kiosk PIN input MUST mask characters as typed, reject `Queue ID` strings, and enforce rate-limited temporary lockouts after repeated failed attempts. A Data Privacy Act of 2012 (RA 10173) notice MUST be displayed prior to document upload, and temporary or printed PDF files MUST be purged immediately upon print completion, cancellation, or 60-second coin inactivity timeout.

### III. Paid-Only Queue Admission & Staging Discipline

Unpaid or partially paid jobs MUST NEVER enter the active print queue. Online e-wallet jobs MUST retain the user's PDF in client browser storage (`IndexedDB` / memory) until idempotent payment confirmation is verified, transmitting the file to the server only afterward. Offline local Wi-Fi cash jobs MUST stage the PDF temporarily ONLY during the active coin payment window and purge it immediately if cancelled, inactive for 60 seconds, or expired. Remote e-wallet jobs MUST prepend an automatically generated `Queue ID` cover page to separate bundles in the physical storage chute, while on-site coin jobs MUST skip the cover page to conserve paper.

### IV. Monorepo Separation & Hardware Abstraction

The repository MUST maintain strict separation across `/design` (FigCraft UI source-of-truth files), `/backend` (core API, SQLite WAL database, queue, and hardware services), `/web-ui` (adaptive PC desktop and mobile customer/operator web app), `/kiosk-ui` (loopback-isolated full-screen touchscreen POS app), and `/shared` (design tokens and shared schemas). Physical dependencies—CUPS printing, ESP32 USB serial coin pulses, and optical break-beam sheet counting—MUST sit behind clean adapter interfaces so local PC development and panel milestone simulations run identically without physical hardware attached.

### V. Design-First FigCraft Gate, Shared Tokens & Provisional Kiosk Calibration

Before writing or substantially altering frontend UI code, screen frames, variables, and component variants MUST first be created and visually approved by the proponents in **FigCraft** (via FigCraft MCP). Approved FigCraft variables MUST map 1:1 into a single three-layer CSS design-token system (`shared/design-tokens.css`: primitive -> semantic -> component) with Tailwind CSS utilities and consistent vector icons (`@phosphor-icons/react`); conflicting styling systems, raw hardcoded hex values in components, and emoji structural icons are prohibited. `/web-ui` MUST deliver first-class layouts on both PC/laptop browsers (`>= 1024px` multi-pane workspace) and mobile smartphones (`375px+` thumb-friendly flow). `/kiosk-ui` MUST parameterize viewport dimensions, spacing, and `clamp()` typography via `--kiosk-*` tokens—targeting a provisional standard laptop widescreen viewport (`1280x720`–`1920x1080`) during early increments and recalibrating cleanly via token updates once the physical 7"–10" touchscreen LCD is purchased.

## Architecture & Technology Constraints

- **UI Design & Prototyping Gate**: FigCraft (local Rust design canvas driven via FigCraft MCP) stores authoritative visual frames, variable modes, and component variants under `design/` prior to React implementation.
- **Backend & Storage**: Python 3.12+ with FastAPI, Uvicorn, and SQLite 3 in Write-Ahead Logging (WAL) mode. Staging directories on Raspberry Pi deployments SHOULD mount on `tmpfs` (RAM disk) to prevent microSD wear.
- **Frontend & Kiosk POS**: Vite + React + TypeScript + Tailwind CSS v4 compiled into static SPA bundles served directly by FastAPI (`/` for `/web-ui`; `/kiosk` and `/api/kiosk/*` restricted via middleware to loopback `127.0.0.1` / `::1` for Chromium `--kiosk` mode).
- **Print Specifications**: Prototype scope is strictly A4 paper supporting both Black-and-White and Color modes (all B&W, all Color, and per-page selection), governed by an Operator `supports_color` setting and configurable per-page rates.

## Incremental Delivery & Spec Kit Workflow

- Spec Kit (`.specify/` and `specs/`) is the single source of truth for specifications, implementation plans, contracts, and task lists; separate ad-hoc planning documents outside Spec Kit MUST NOT be created.
- Execution within UI-bearing increments MUST stop at the **FigCraft Visual Sign-Off Gate** until the proponents review and approve the generated FigCraft frames before proceeding to application source code tasks.
- Features follow the CpE 481 incremental milestones: Increment 1 (40%: FigCraft UI sign-off + local PC `/web-ui`, `/kiosk-ui` POS UI, PDF parsing, dynamic pricing, and backend foundation), Increment 2 (60%: Raspberry Pi hosting, local Wi-Fi AP, physical LCD calibration if acquired, and automated CUPS printing), Increment 3 (80%: PayMongo/Xendit + ESP32 coin validation, two-code gatekeeping, and unified FIFO queue), and Increment 4 (100%: enclosure, storage chute cover pages, break-beam sheet verification, Operator refund desk, and usability evaluation).
- Any conflict between implementation code, FigCraft designs, academic proposal documents, and active Spec Kit artifacts MUST be surfaced explicitly to the project proponents before choosing a path.

## Governance

This Constitution supersedes ad-hoc conventions across the Printonomi repository. Amendments require an explicit update to `.specify/memory/constitution.md`, a semantic version bump (`MAJOR` for principle removals or incompatible redefinitions, `MINOR` for new principles or expanded constraints, `PATCH` for clarifications), and a consistency check against active `specs/` artifacts. Every implementation plan (`plan.md`) MUST pass a documented Constitution Check gate before implementation tasks begin.

**Version**: 1.1.0 | **Ratified**: 2026-11-24 | **Last Amended**: 2026-11-24
