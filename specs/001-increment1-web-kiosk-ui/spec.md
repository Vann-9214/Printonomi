# Feature Specification: Increment 1 — Design-First UI Blueprint, Adaptive Web App, Kiosk POS Interface & Local Core Foundation

**Feature Branch**: `001-increment1-web-kiosk-ui`

**Created**: 2026-11-24

**Status**: Draft

**Input**: User description: "Design the complete Printonomi UI first in our local design canvas (PC Desktop Website, Mobile Website, and Provisional Laptop Widescreen Kiosk POS) with a mandatory visual review gate before coding, then execute Increment 1 (40% milestone) on a local PC environment: adaptive responsive customer/operator website for PDF upload, client-side page preview, per-page B&W and Color settings, and live pricing, plus the full-screen Kiosk POS touchscreen interface (sanitized queue/pick-up boards, 31-key masked alphanumeric PIN pad, coin session, excess credit, and maintenance alert flows) backed by a shared local server."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Complete Visual UI Design & Sign-Off Before Code Execution (Priority: P1) 🎯 Design Gate

Before any application code is built, the project proponents inspect a complete, structured set of high-fidelity design frames, color/spacing/viewport token variables, and reusable UI components covering every Increment 1 screen across **PC Desktop Website**, **Mobile Smartphone Website**, and **Widescreen Kiosk POS** (including a viewport variable preset for the provisional laptop screen and future 7"–10" LCD screens), verify visual polish, privacy compliance, and touch ergonomics, and grant explicit approval to start coding.

**Why this priority**: Prevents costly UI rework during coding by letting the proponents visually verify layout hierarchy, POS ergonomics, and responsive PC vs. mobile workflows first, acting as an explicit stop-and-approve gate prior to software implementation.

**Independent Test**: Open the generated design workspace file, inspect all 4 organized pages (Design System & Variables, PC Desktop Website frames, Mobile Website frames, and Kiosk POS frames), verify contrast, touch target sizes, absence of private filenames/PINs on Kiosk frames, and switch Kiosk viewport variable presets without layout breakage.

**Acceptance Scenarios**:

1. **Given** the design workspace is generated, **When** the proponents open the Design System page, **Then** color tokens (Light Web mode and Dark Kiosk POS mode), typography scales, spacing tokens, Kiosk screen-calibration modes (Provisional Laptop Widescreen vs. Future 7"/10" LCD), and core reusable component states are cleanly organized and linked to all screen frames.
2. **Given** the PC Desktop (`1440x900`), Mobile (`390x844`), and Kiosk POS (`1366x768`) pages are generated, **When** the proponents inspect all 16 screen frames, **Then** every required flow (RA 10173 upload, per-page B&W/Color studio, checkout/PIN ticket, live job tracker, operator pricing portal, Kiosk idle queue/pick-up split screen, Wi-Fi QR modal, 31-key masked PIN pad + lockout, 60s coin session, excess credit, and maintenance alerts) is visually complete with zero clipped elements or privacy leaks.
3. **Given** all design frames pass contrast (`>= 4.5:1`) and touch-target (`>= 48px` mobile / `>= 56px` POS) checks, **When** the system reaches the end of User Story 1, **Then** execution pauses cleanly until the proponents review and approve the designs before any frontend/backend source code is written.

---

### User Story 2 - Upload PDF & Configure Print Settings on PC or Mobile (Priority: P2)

A customer (accessing Printonomi from either a laptop/desktop browser or a mobile smartphone) views live machine readiness and current per-page rates, reads and acknowledges the pre-upload Data Privacy Act of 2012 (RA 10173) notice, selects or drags-and-drops an A4 PDF document, immediately sees the total page count and rendered page previews without waiting for a full remote server round-trip, configures page ranges, selects Black-and-White vs. Color modes (all B&W, all Color, or custom per-page selection), adjusts copy count, and observes an instant, itemized total price update matching the approved visual design.

**Why this priority**: Directly fulfills the core CpE 481 Increment 1 (40%) functional grading requirement across both PC desktop and mobile viewports once visual design is signed off.

**Independent Test**: Open the website in both a desktop viewport (`1280x800+`) and a mobile viewport (`375x812`), attempt an invalid non-PDF upload (verify rejection), select a multi-page PDF, toggle individual pages between B&W and Color, adjust page ranges and copies, and verify the itemized total matches `(BW Pages * BW Rate + Color Pages * Color Rate) * Copies`.

**Acceptance Scenarios**:

1. **Given** a customer is on the upload screen, **When** they view the upload area before selecting a file, **Then** a concise RA 10173 privacy notice clearly states that uploaded files are used strictly for printing and deleted immediately afterward.
2. **Given** a customer selects or drops a valid 6-page PDF (`<= 25 MB`), **When** client-side document parsing completes, **Then** the interface displays `6 pages` along with rendered page thumbnails (in a multi-column studio grid alongside a sticky summary sidebar on PC desktop, and in a stacked flow with a sticky bottom price bar on mobile).
3. **Given** a 6-page PDF is loaded with default rates (`₱2.00` B&W, `₱5.00` Color), **When** the customer sets `Pages 1-5` to B&W, `Page 6` to Color, and `Copies = 2`, **Then** the displayed price updates immediately to `₱30.00` (`(5 * ₱2.00 + 1 * ₱5.00) * 2`).
4. **Given** a customer selects a `.docx`, `.png`, corrupted PDF, or a PDF exceeding `25 MB`, **When** validation runs, **Then** the file is rejected immediately with a clear, actionable error message and cannot proceed to configuration.

---

### User Story 3 - Kiosk Touchscreen Public Queue, Pick-Up Board & Masked PIN Entry (Priority: P3)

A walk-in user or bystander approaches the kiosk screen (displayed full-screen on a standard laptop widescreen during Increment 1 prior to physical LCD purchase) to view live machine health, per-page rates, local Wi-Fi connection instructions, active printing progress, waiting queue, and "Ready for pick-up" bundle list using strictly public `Queue ID`s (`Q-104`), and taps "Pay / Manage with Job PIN" to enter their private 6-character alphanumeric `Job PIN` on an on-screen POS keypad with masked input and brute-force lockout protection.

**Why this priority**: Implements the approved Kiosk POS split screen and enforces Printonomi's non-negotiable two-code privacy rules (`Queue ID` vs. `Job PIN`).

**Independent Test**: Open the Kiosk POS interface full-screen (`F11`) on a standard widescreen laptop, verify zero filenames or `Job PIN`s appear anywhere on the queue or pick-up boards, open the on-screen alphanumeric PIN pad, type characters (confirming `•` masking and absence of ambiguous `0, O, 1, I, L` keys), submit a public `Queue ID` like `Q-104` (confirm rejection), and submit 5 invalid PINs in a row (confirm temporary countdown lockout).

**Acceptance Scenarios**:

1. **Given** the Kiosk POS idle screen is displayed on a widescreen laptop (`1280x720`–`1920x1080`), **When** active, queued, and finished jobs exist, **Then** the display shows only `Queue ID`s, sheet progress, and machine status—never document filenames, page previews, or `Job PIN`s.
2. **Given** a walk-in user opens the Kiosk PIN keypad, **When** they tap characters on the 31-key non-ambiguous alphanumeric pad (`2–9`, `A–Z` excluding `O, I, L`), **Then** each character is masked immediately on screen (`• • • • • •`) without triggering any operating-system pop-up keyboard.
3. **Given** a bystander attempts to enter a visible public `Queue ID` (such as `Q104` or `Q-104`) or submits 5 consecutive invalid PINs, **When** verification runs, **Then** public `Queue ID` formats are explicitly rejected and the 5th failed attempt triggers a visible 60-second keypad lockout countdown.

---

### User Story 4 - Interactive Kiosk Coin Session, Excess Credit & Maintenance Alert Previews (Priority: P4)

During local PC testing and academic panel checking, presenters and walk-in test users step through the complete Kiosk POS transaction states—entering a valid staged `Job PIN` to open the Coin Payment screen (with pre-insertion change policy, 60-second inactivity countdown, and live `Due / Inserted / Remaining` counters), testing excess coin credit choices (`Apply Credit to Another Job PIN` vs. `Log for Manual Refund`), and triggering simulated hardware alerts (`Out of Paper`, `Paper Jam`, `Local Coin-Only Offline Mode`) to verify non-crashing POS visual feedback.

**Why this priority**: Translates the approved Kiosk POS transaction and maintenance frames into live interactive screens for Increment 1 panel demonstrations.

**Independent Test**: Enter a demo staged `Job PIN` on the Kiosk POS screen, simulate coin insertions up to and beyond the job price, verify the 60-second timer resets on each coin event, verify the excess-credit screen offers transfer-to-PIN and log-for-refund options, and toggle simulated `Paper Jam` and `Offline Coin-Only` states to verify immediate banner/overlay updates.

**Acceptance Scenarios**:

1. **Given** a walk-in user enters a valid staged `Job PIN` for a `₱6.00` job, **When** the Coin Payment POS view opens, **Then** the no-physical-change policy is displayed prior to coin insertion alongside `₱6.00 Due`, `₱0.00 Inserted`, `₱6.00 Remaining`, and a live `60s` countdown timer.
2. **Given** `₱10.00` in simulated coins is inserted for a `₱6.00` job, **When** full payment is reached, **Then** the job transitions into the paid queue and the Kiosk displays `₱4.00` leftover credit with touch actions to apply it immediately toward another unpaid `Job PIN` or finish and log `₱4.00` for manual operator refund.
3. **Given** the machine state changes to `Paper Jam`, `Out of Paper`, or `Offline Coin-Only Mode`, **When** the Kiosk UI receives the state update, **Then** the top status banner and maintenance alert clearly communicate the condition and queue pause state without exposing private job data.

---

### User Story 5 - Checkout/Tracker Preview & Operator Live Pricing Configuration (Priority: P5)

A customer proceeds from document configuration to preview Cashless (online e-wallet) vs. Cash (on-site coin) checkout, views their issued `Queue ID` + private `6-character Job PIN` ticket (with a save/screenshot prompt for Guests), and previews the live Customer Job Tracker (`Queued`, `Printing`, `Ready for Pick-up`, `Paused`) on PC or mobile; meanwhile, an Operator opens the Operator configuration view to adjust per-page B&W/Color prices or toggle Color printer availability (`supports_color`), immediately updating calculations across both the Website and Kiosk interfaces.

**Why this priority**: Connects customer preparation, dual-identifier issuance, remote queue tracking, and dynamic shop-owner pricing into a unified end-to-end Increment 1 loop.

**Independent Test**: Open the Operator view, change B&W rate from `₱2.00` to `₱3.00` and toggle `supports_color` off and back on, then verify both the Customer Website price calculator and the Kiosk `StatusBanner` immediately reflect the updated rates and color availability.

**Acceptance Scenarios**:

1. **Given** an Operator updates per-page pricing (e.g., B&W `₱3.00`, Color `₱6.00`), **When** a customer loads or refreshes print settings and the Kiosk displays its status bar, **Then** both interfaces display and calculate using the newly saved rates.
2. **Given** an Operator sets `supports_color` to `false` (monochrome printer attached), **When** a customer configures a PDF, **Then** Color selection options are visibly disabled/locked to Black-and-White with an explanatory badge.
3. **Given** a Guest stages a print job preview, **When** identifiers are issued, **Then** both a public `Queue ID` and a private 6-character `Job PIN` (excluding `0, O, 1, I, L`) are shown on the customer's device with an explicit prompt to save or screenshot the `Job PIN`.

---

### Edge Cases

- **Design-to-Code Drift**: Any visual adjustment requested by the proponents during the User Story 1 design review MUST update the design tokens/frames first so implemented views never diverge from the signed-off design.
- **Invalid or Oversized Uploads**: Non-PDF files, empty `0-byte` files, encrypted/password-protected PDFs that cannot be parsed, or PDFs over the configured size limit (`25 MB` default) MUST fail gracefully with specific user-facing messages and never crash the page.
- **Out-of-Bounds or Malformed Page Ranges**: Entering `0`, `1-50` on a 10-page document, reversed ranges (`8-3`), or duplicate ranges (`1-3, 2-4`) MUST validate inline, deduplicate overlapping page indices accurately so customers are never double-charged for the same page in a single copy, and block checkout until valid.
- **Offline Local Mode Cashless Restriction**: When the machine state is set to `Offline / Local Coin-Only`, Cashless (GCash/Maya) checkout MUST be disabled on the customer website with a clear explanation that internet is unavailable, leaving Cash (Coins at Kiosk) selectable.
- **Kiosk Accidental Browser Gestures**: Pinch-zoom, double-tap zoom, text selection, drag-and-drop ghosting, and right-click/long-press context menus MUST be disabled on the Kiosk POS surface.
- **Provisional Laptop Widescreen vs. Future Physical LCD**: Because the physical 7"–10" Raspberry Pi touchscreen is not yet purchased in Increment 1, both the design workspace and the Kiosk UI MUST fill standard widescreen laptop viewports (`1280x720` up to `1920x1080`) without vertical/horizontal scrollbars or clipped keypads, while keeping layout dimensions modular for quick LCD recalibration in Increment 2.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System workflow MUST produce a complete set of visual design frames, token variables, and reusable component states covering PC Desktop Website, Mobile Website, and Widescreen Kiosk POS—and pause at an explicit proponent approval gate—before application source code is implemented.
- **FR-002**: System MUST provide two distinct user-facing applications sharing a single authoritative local backend: an adaptive Customer/Operator Website (supporting both PC desktop widescreen and mobile smartphone viewports) and a full-screen Kiosk POS Touchscreen Interface.
- **FR-003**: Customer Website MUST display a Data Privacy Act of 2012 (RA 10173) notice before file upload stating that documents are used strictly for printing and deleted immediately afterward.
- **FR-004**: Customer Website MUST validate selected files for PDF format and maximum file size (`25 MB` default) and extract exact page counts and page visual previews locally in the user's browser before server transmission.
- **FR-005**: Customer Website MUST allow users to configure copy count (`1–99`), custom page selections (`All` or comma-separated pages/ranges such as `1-5, 8`), and color mode (`All B&W`, `All Color`, or `Custom Per-Page` B&W vs. Color assignment).
- **FR-006**: Customer Website MUST dynamically calculate and display an itemized total price using `(Selected BW Pages * BW Rate + Selected Color Pages * Color Rate) * Copies` based on live rates retrieved from the backend.
- **FR-007**: On PC/laptop viewports (`>= 1024px`), Customer Website MUST present a multi-pane studio workspace (multi-column page preview grid beside a sticky configuration and price summary panel); on mobile viewports (`< 768px`), it MUST present a single-column flow with a sticky bottom price and action bar.
- **FR-008**: System MUST store configurable shop settings (`bw_price_per_page`, `color_price_per_page`, `supports_color`, `max_upload_mb`, `pickup_timeout_minutes`) persistently on the local server with Increment 1 defaults of `₱2.00` B&W, `₱5.00` Color, `supports_color = true`, and `25 MB`.
- **FR-009**: When `supports_color` is disabled by the Operator, Customer Website MUST lock all pages to Black-and-White and disable Color selection controls.
- **FR-010**: System MUST generate job identifiers in pairs: a sequential public `Queue ID` (e.g., `Q-101`) and a cryptographically random 6-character alphanumeric `Job PIN` strictly using the 31-character unambiguous alphabet `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (`0, O, 1, I, L` excluded).
- **FR-011**: Kiosk POS Interface MUST display a persistent top status banner showing machine connectivity/health state (`Online & Ready`, `Local Coin-Only Mode`, or `Queue Paused — Maintenance Alert`), active per-page rates, a local Wi-Fi / web upload QR helper, and current time.
- **FR-012**: Kiosk POS Interface MUST display the active printing job, the FIFO waiting queue, and the "Ready for pick-up" list using ONLY public `Queue ID`s and progress/status indicators—strictly omitting filenames, user identities, page thumbnails, and `Job PIN`s.
- **FR-013**: Kiosk POS Interface MUST provide an on-screen 31-key alphanumeric touch keypad (`>= 48x48px` target size, `>= 56x56px` preferred on POS) that masks typed characters (`•`), rejects `Queue ID` strings, and enforces a 60-second temporary lockout after 5 consecutive invalid PIN attempts.
- **FR-014**: Kiosk POS Interface MUST include interactive views for the 60-second Coin Payment session (displaying the no-physical-change policy, `Due`, `Inserted`, and `Remaining` amounts, countdown ring, and Cancel action) and the Excess Coin Credit resolution screen (`Apply Credit to Another Job PIN` or `Log Unused Credit for Manual Refund`).
- **FR-015**: Kiosk POS Interface MUST include high-contrast maintenance and offline alert states (`Out of Paper`, `Paper Jam`, `Printer Disconnected`, `Local Coin-Only Mode`) and a clearly labeled local-development simulation toolbar (hidden in production mode) so all queue, coin-pulse, and hardware-fault UI states can be demonstrated live during Increment 1 checking.
- **FR-016**: Kiosk POS Interface (both design frames and implemented views) MUST render cleanly without page scrollbars on standard widescreen laptop displays (`1280x720` to `1920x1080`) for Increment 1 while isolating screen-scale metrics so the layout can be recalibrated once the physical 7"–10" touchscreen LCD is acquired.
- **FR-017**: Kiosk POS routes MUST be restricted to local loopback access (`127.0.0.1` / `localhost`) by default so remote network clients cannot open or interact with the physical kiosk screen interface.
- **FR-018**: Customer Website MUST include interactive UI views for Guest vs. Registered mode selection, Cashless vs. Cash payment method selection, `Job PIN` + `Queue ID` ticket confirmation (with Guest screenshot/save prompt), and a Live Job Dashboard preview (`Queued`, `Printing`, `Ready for Pick-up`, `Paused`, `Cancelled`).
- **FR-019**: System MUST provide an Operator Configuration view allowing authorized adjustment of per-page B&W and Color rates, `supports_color` toggle, and live inspection of simulated machine health and queue entries.
- **FR-020**: All fonts, icons, and client-side scripts across both Website and Kiosk interfaces MUST function completely offline with zero external internet dependencies.
- **FR-021**: Server-side PDF validation endpoint MUST verify `%PDF-` file signature and size bounds independently of client-side checks.

### Key Entities *(include if feature involves data)*

- **DesignTokenSet**: Authoritative visual variables organized into Primitives, Semantic Themes (Web Light vs. Kiosk POS Dark), and Kiosk Viewport Calibration presets (Laptop Provisional vs. Future 7"/10" LCD).
- **SystemSettings**: Authoritative shop configuration including B&W price per page, Color price per page, color printing capability flag (`supports_color`), maximum upload size in MB, and ready-for-pickup display timeout.
- **JobPreviewRecord**: Represents a staged or simulated print request during Increment 1, holding `Queue ID`, `Job PIN`, total PDF pages, selected B&W page list, selected Color page list, copy count, calculated total price, payment method, lifecycle status, and timestamps—never exposing filename or `Job PIN` in public queue projections.
- **PinLockoutState**: Tracks consecutive failed PIN verification attempts and active lockout expiration timestamp on the Kiosk keypad.
- **MachineStatusState**: Represents current kiosk operational health (`online_ready`, `offline_coin_only`, `paused_out_of_paper`, `paused_paper_jam`, `paused_printer_offline`) and active printing sheet progress.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of Increment 1 target screens (16 frames across PC Web, Mobile Web, and Kiosk POS) are visually authored, audited for contrast (`>= 4.5:1`) and touch targets (`>= 48px` mobile / `>= 56px` POS), and approved by the proponents prior to starting application code tasks.
- **SC-002**: Users on both a PC browser (`1280x800`) and a mobile smartphone viewport (`375x812`) can select a 10-page PDF, view rendered page thumbnails, customize per-page B&W/Color settings, and verify the exact calculated price in under 45 seconds.
- **SC-003**: 100% of price calculations across all combinations of custom page ranges, per-page B&W/Color toggles, copy counts, and Operator rate updates match manual arithmetic to the centavo (`₱0.01`) with zero page double-counting.
- **SC-004**: 100% of invalid file uploads (non-PDF extensions, spoofed non-PDF files, and files over `25 MB`) are blocked prior to checkout with a visible user-facing explanation.
- **SC-005**: 0 private identifiers (`Job PIN`s, document filenames, or document page previews) appear anywhere in the Kiosk POS design frames, implemented views, or public queue payloads across all idle, printing, pick-up, and error states.
- **SC-006**: 100% of generated `Job PIN`s are 6 characters long, contain zero ambiguous characters (`0`, `O`, `1`, `I`, `L`), reject public `Queue ID` inputs on the Kiosk keypad, and trigger a 60-second keypad lockout immediately on the 5th consecutive wrong attempt.
- **SC-007**: Both Website and Kiosk POS interfaces load with intact typography, icons, and PDF preview parsing when host internet access is completely disconnected (`100%` offline asset self-sufficiency).
- **SC-008**: Kiosk POS interface displays all main panels (`StatusBanner`, `QueueBoard`, `PickupBoard`, and `AlphaNumPinPad` / `CoinPaymentView`) with zero page overflow scrollbars across standard laptop widescreen resolutions (`1280x720` to `1920x1080`).
- **SC-009**: Updating per-page pricing or `supports_color` in the Operator Configuration view reflects on both the Customer Website and Kiosk POS status banner within 2 seconds.

## Assumptions

- **Pre-Code Design Gate**: A local design tool integrated with the AI workspace is connected before User Story 1 executes so all 16 UI frames can be generated programmatically, reviewed interactively by the proponents, and saved in `design/` before coding starts.
- **Milestone Scope Boundary (Increment 1 — 40%)**: Physical Raspberry Pi deployment and live CUPS USB printer execution belong to Increment 2 (60%), while live PayMongo/Xendit webhooks and physical ESP32 coin-acceptor/break-beam interrupts belong to Increments 3–4 (80%–100%). Increment 1 provides real PDF parsing, real pricing & PIN logic, persistent local configuration, and a clearly marked simulation adapter for demonstrating hardware/payment states on a local PC.
- **Provisional Kiosk Display Hardware**: Because the physical 7-inch or 10-inch touchscreen LCD has not been purchased yet, Kiosk POS frames and code are provisionally calibrated for a standard laptop widescreen display (`16:9` / `16:10`) in Increment 1 and will be recalibrated via centralized viewport/spacing tokens once the LCD unit arrives.
- **Paper Format & Default Rates**: Prototype scope targets standard A4 paper only, starting at `₱2.00` per B&W page and `₱5.00` per Color page with `supports_color = true` and a `25 MB` file-size cap, all editable at runtime via the Operator Configuration view.
