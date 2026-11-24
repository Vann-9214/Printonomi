# Phase 1 UI Contract: FigCraft MCP Canvas, Variables, Components & Frames

**Feature**: `001-increment1-web-kiosk-ui`
**Target File**: `design/printonomi-increment1.figcraft`
**Gate Rule**: All items in this contract MUST be generated in FigCraft via MCP, programmatically audited, and explicitly approved by the user BEFORE Phase 3+ source code tasks execute.

---

## 1. FigCraft Variable Collections (Maps 1:1 to `shared/design-tokens.css`)

### Collection A: `01-Primitives` (Single Mode: `Base`)
- **Brand & Accent**: `blue-500` (`#3B82F6`), `blue-600` (`#2563EB`), `blue-700` (`#1D4ED8`)
- **Neutral Slate**: `slate-50` (`#F8FAFC`), `slate-100` (`#F1F5F9`), `slate-200` (`#E2E8F0`), `slate-400` (`#94A3B8`), `slate-600` (`#475569`), `slate-800` (`#1E293B`), `slate-900` (`#0F172A`), `slate-950` (`#0B1120`), `white` (`#FFFFFF`)
- **Semantic Status**: `emerald-500` (`#10B981`), `emerald-600` (`#059669`), `amber-500` (`#F59E0B`), `rose-500` (`#EF4444`)
- **Spacing Rhythm (`4/8px`)**: `space-1` (`4`), `space-2` (`8`), `space-3` (`12`), `space-4` (`16`), `space-6` (`24`), `space-8` (`32`), `space-12` (`48`)
- **Radius**: `radius-sm` (`8`), `radius-md` (`12`), `radius-lg` (`16`), `radius-pill` (`9999`)

### Collection B: `02-Semantic-Surface` (2 Modes)
| Variable | Mode 1: `Web-Light` (`/web-ui`) | Mode 2: `Kiosk-POS-Dark` (`/kiosk-ui`) |
| :--- | :--- | :--- |
| `bg-canvas` | `slate-50` (`#F8FAFC`) | `slate-950` (`#0B1120`) |
| `bg-surface` | `white` (`#FFFFFF`) | `slate-900` (`#0F172A`) |
| `bg-elevated` | `slate-100` (`#F1F5F9`) | `slate-800` (`#1E293B`) |
| `text-primary` | `slate-900` (`#0F172A`) | `slate-50` (`#F8FAFC`) |
| `text-secondary` | `slate-600` (`#475569`) | `slate-400` (`#94A3B8`) |
| `border-subtle` | `slate-200` (`#E2E8F0`) | `slate-800` (`#1E293B`) |
| `action-primary` | `blue-600` (`#2563EB`) | `blue-500` (`#3B82F6`) |

### Collection C: `03-Kiosk-Calibration` (3 Modes — Solves Provisional Laptop vs. Future LCD!)
| Variable | Mode 1: `Laptop-Provisional` *(Active Increment 1)* | Mode 2: `Future-LCD-10in` | Mode 3: `Future-LCD-7in` |
| :--- | :--- | :--- | :--- |
| `kiosk-width` | `1366` | `1280` | `1024` |
| `kiosk-height` | `768` | `800` | `600` |
| `kiosk-header-h` | `68` | `64` | `56` |
| `kiosk-gutter` | `24` | `20` | `16` |
| `kiosk-key-size` | `64` | `60` | `52` |
| `kiosk-queue-font` | `28` | `26` | `22` |

---

## 2. Typography & Icon Rules in FigCraft

- **Heading & UI Font**: `Inter` (`SemiBold 600` / `Bold 700` headings, `Regular 400` / `Medium 500` body)
- **Monospace / Tabular Font**: `JetBrains Mono` (`SemiBold 600` / `Bold 700`) applied to ALL `Queue ID`s (`Q-104`), masked PIN slots (`•`), PHP amounts (`₱30.00`), sheet counters (`3 / 8`), and timers (`00:58`)
- **Icons**: Vector SVG icons matching Phosphor style (`2px` consistent stroke, zero emoji characters anywhere on canvas)

---

## 3. Canvas Organization (4 Pages, Reusable Components + 16 Screen Frames)

### Page 1: `00 • Design System & Components`
Reusable Auto-Layout Component Sets with Variants:
1. `StatusPill`: `OnlineReady` | `OfflineCoinOnly` | `QueuePausedError`
2. `Button`: `Size=Web(48h)|POS(60h)`, `Variant=Primary|Secondary|Danger|Ghost`, `State=Default|Pressed|Disabled`
3. `PageThumbCard`: `Mode=BW(Grayscale)|Color`, `Included=True|Excluded`
4. `QueueItemRow`: `State=Printing(Progress)|Queued|Paused` *(Queue ID + sheet progress ONLY)*
5. `PickupBadgeCard`: High-contrast Emerald `Q-XXX` ready card
6. `PosPinKey`: `State=Default|Active|Locked` (`>= 56x56` hit area) + `PinMaskedSlot` (`Empty|Filled|Error`)
7. `PriceSummaryCard`: Desktop sticky card variant & Mobile bottom bar variant

### Page 2: `01 • Web UI — PC Desktop (1440×900)`
1. **`PC-01 • Home & Upload Studio (Empty)`**: Top horizontal navbar (`Printonomi`, `Print Studio`, `Track Job`, `Operator`, live `Online • 2 in Queue` pill, `Guest / Sign In`) + 2-pane layout: Left RA 10173 Data Privacy notice & large PDF drag-and-drop zone; Right disabled/empty sticky summary card showing current rates (`₱2.00 B&W • ₱5.00 Color`).
2. **`PC-02 • Print Studio (6-Page PDF Configured)`**: Left 65% showing `3-column` A4 PDF thumbnail gallery (`Pages 1–5` grayscale B&W badge, `Page 6` vibrant Color badge, hover/click toggle); Right 35% sticky configuration sidebar (`Range: 1-6`, `Mode: Custom Per-Page`, `Copies: 2`, itemized total `₱30.00` + `Proceed to Checkout` CTA).
3. **`PC-03 • Checkout & Two-Code Ticket Modal`**: Payment method selection (`GCash / Maya Online` vs. `Cash Coins at Kiosk`) + issued confirmation modal displaying Public `Q-105` and Private `7K3M9P` PIN with Guest save/download prompt.
4. **`PC-04 • Customer Live Queue & Job Tracker`**: 2-column widescreen dashboard: Left live step tracker (`Paid` -> `Queued #1` -> `Printing` -> `Ready in Storage Chute`), `Q-105`, hidden/revealable `Job PIN`, and `Cancel` / `Mark Received` / `Report Print Defect` actions; Right machine health & saved account jobs list.
5. **`PC-05 • Operator Configuration & Monitor Portal`**: Widescreen admin view with editable `B&W Rate`, `Color Rate`, `Supports Color` switch, `Max Upload MB`, PIN Refund Verification lookup box, and simulated machine status overview.

### Page 3: `02 • Web UI — Mobile Smartphone (390×844)`
6. **`MOB-01 • Mobile Upload & RA 10173 Notice`**: Compact top header (`Logo` + `Online` badge), Guest/Account banner, RA 10173 privacy card, and thumb-friendly tap-to-upload PDF zone (`>= 48px` targets).
7. **`MOB-02 • Mobile Print Settings & Sticky Price Bar`**: Compact `2-column` scrollable page preview strip (`B&W` / `Color` tap chips), range & copies controls, and **Sticky Bottom Price Bar** (`6 pages • 2 copies • ₱30.00` + `Checkout` button).
8. **`MOB-03 • Mobile Checkout & Screenshot Ticket`**: Cashless vs. Coin selection (showing disabled Cashless state note when offline) + full-screen screenshot-ready `Queue ID` + `6-char Job PIN` card.
9. **`MOB-04 • Mobile Live Job Tracker`**: Single-column live progress card, queue position, machine health banner, and full-width `Cancel` / `Mark Received` / `Report Issue` buttons.
10. **`MOB-05 • Mobile Operator Quick Settings`**: Stacked mobile cards for shop owners to adjust per-page rates or check printer alerts from a smartphone.

### Page 4: `03 • Kiosk POS — Provisional Laptop Widescreen (1366×768)`
*(Bound to `02-Semantic-Surface: Kiosk-POS-Dark` and `03-Kiosk-Calibration: Laptop-Provisional`, `overflow: hidden`)*
11. **`POS-01 • Idle Split-Screen Queue & Pick-Up Display`**: Top `StatusBanner` (`Online & Ready`, `A4 B&W ₱2.00 • Color ₱5.00`, `Connect Wi-Fi / Upload QR` button, clock); Left 62% showing `Now Printing Q-104 (Sheet 3 of 8)`, FIFO `Up Next` (`Q-105`, `Q-106`), and Emerald `Ready for Pick-Up` (`Q-102`, `Q-103`) — **ZERO filenames, ZERO PINs**; Right 38% showing large `Pay Staged Job with Coins` and `Manage Job via PIN` touch cards.
12. **`POS-02 • Connect Local Wi-Fi & Upload QR Modal`**: Scrim overlay displaying `1) Join Wi-Fi: Printonomi-Kiosk` QR + `2) Scan to Upload PDF` QR + captive-portal helper tip (`Tap "Keep Wi-Fi Connection" if prompted on Android/iOS`).
13. **`POS-03 • 31-Key Masked Alphanumeric PIN Pad & Lockout State`**: Split/modal POS keypad with 6 masked slots (`• • • _ _ _`), 31 large non-ambiguous keys (`2–9`, `A–Z` without `O, I, L`, `>= 56x56px`), `Backspace`, `Clear`, `Verify PIN`, plus companion frame/variant showing the **60-second Lockout Countdown** after 5 wrong attempts and `Queue ID Rejected` banner.
14. **`POS-04 • Active 60-Second Coin Payment Session`**: Pre-coin no-physical-change policy banner, circular/bar `00:54` countdown indicator, giant tabular counters (`Total Due ₱30.00`, `Inserted ₱20.00`, `Remaining ₱10.00`), and `Cancel Session` button.
15. **`POS-05 • Excess Coin Credit Resolution`**: Confirmation `Q-105 Added to Queue!` + `₱5.00 Excess Credit` highlight with two oversized POS buttons: `Apply ₱5.00 to Another Job PIN` and `Finish & Log ₱5.00 for Manual Refund`.
16. **`POS-06 • Maintenance & Offline Alert States`**: Composite showcase of `Queue Paused — Paper Jam / Out of Paper` red alert state and `Local Coin-Only Mode (Internet Disconnected)` amber banner + subtle bottom-corner `Dev Simulator` pill indicator.

---

## 4. Automated FigCraft Audit Checklist (Must Pass Before User Sign-Off)

- [ ] Contrast ratio `>= 4.5:1` on all primary/secondary body text in both `Web-Light` and `Kiosk-POS-Dark` modes.
- [ ] All interactive controls `>= 48x48px` on Mobile frames and `>= 56x56px` on Kiosk POS frames.
- [ ] Zero occurrences of `.pdf` filenames, document previews, or unmasked 6-character PIN strings anywhere on `POS-01` through `POS-06`.
- [ ] Zero ambiguous characters (`0`, `O`, `1`, `I`, `L`) present on the `POS-03` keypad grid (exact key count = 31 character keys + Clear/Backspace/Submit).
- [ ] Zero content clipping or vertical overflow on `1366x768` Kiosk POS frames; switching `03-Kiosk-Calibration` mode to `Future-LCD-10in` (`1280x800`) and `Future-LCD-7in` (`1024x600`) preserves Auto-Layout integrity.
