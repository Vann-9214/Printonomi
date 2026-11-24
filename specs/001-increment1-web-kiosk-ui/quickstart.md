# Quickstart: Stage A (FigCraft UI Review) & Stage B (Local PC Verification)

**Feature**: `001-increment1-web-kiosk-ui`

---

## Stage A: FigCraft MCP Connection & Pre-Code UI Sign-Off (RUN THIS FIRST)

Before any `/backend`, `/web-ui`, or `/kiosk-ui` code is generated, we create and review the entire UI inside **FigCraft**:

1. **Connect FigCraft MCP**:
   - Launch **FigCraft** locally and ensure its MCP server entry is active in your Antigravity MCP config (restart/reload MCP servers if you just added it so `figcraft` tools appear in the session).
2. **Generate the UI Blueprint (`Phase 1` & `Phase 2` of `tasks.md`: `T001`–`T008`)**:
   - Run `/speckit-implement` (or instruct the agent: *"Start Stage A in FigCraft"*).
   - The agent drives FigCraft MCP per [contracts/figcraft-ui-spec.md](file:///C:/Users/Ivan/Documents/GitHub/Printonomi/specs/001-increment1-web-kiosk-ui/contracts/figcraft-ui-spec.md) to build:
     - `00 • Design System & Components` (Variables for `Web-Light`, `Kiosk-POS-Dark`, and `Kiosk-Calibration` modes `Laptop 1366x768` / `10in 1280x800` / `7in 1024x600`, plus 7 component sets)
     - `01 • Web UI — PC Desktop (1440×900)` (`PC-01`..`PC-05`)
     - `02 • Web UI — Mobile Smartphone (390×844)` (`MOB-01`..`MOB-05`)
     - `03 • Kiosk POS — Provisional Laptop Widescreen (1366×768)` (`POS-01`..`POS-06`)
3. **Review & Sign Off (`T009` Gate)**:
   - Inspect the frames in FigCraft, request any visual/layout tweaks directly, and try switching the `03-Kiosk-Calibration` variable mode to see how the Kiosk layout adapts to 7" and 10" LCDs.
   - Reply **"Approve FigCraft UI, continue execution"** to unlock Stage B (`Phase 3`–`Phase 9`).

---

## Stage B: Local PC Code Execution & Panel Verification (RUN AFTER FIGCRAFT SIGN-OFF)

### Prerequisites (Local Windows / Linux PC)

- **Python**: `3.12+` (verified `Python 3.14.7` on dev machine)
- **Node.js**: `20 LTS+` and `npm`
- **Modern Browser**: Chrome / Edge / Chromium

### 1. Install & Start Locally

```powershell
# Terminal 1 — Authoritative FastAPI + SQLite Server (:8000)
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Adaptive PC + Mobile Customer/Operator Website (:5173)
cd web-ui
npm install
npm run dev

# Terminal 3 — Full-Screen Widescreen Kiosk POS Interface (:5174)
cd kiosk-ui
npm install
npm run dev
```

### 2. Step-by-Step Panel Checking Walkthrough (Increment 1 — 40%)

1. **Privacy & Upload Validation (`web-ui` on PC Desktop `1280px+` & Mobile `375px`)**:
   - Open `http://localhost:5173`. Confirm the **RA 10173 Data Privacy Notice** appears prior to upload.
   - Try uploading a `.txt` or `.jpg` file -> confirm immediate rejection.
   - Select a multi-page `.pdf` -> confirm instant client-side page count extraction and rendered A4 page thumbnails matching `PC-02` (2-pane studio on PC) and `MOB-02` (stacked + sticky bottom bar on Mobile).
2. **Per-Page Color/B&W & Dynamic Pricing**:
   - Set `Pages 1-5` to B&W and `Page 6` to Color with `Copies = 2` (at default `₱2.00` B&W / `₱5.00` Color) -> confirm instant `₱30.00` calculation.
   - Stage the job as **On-Site Cash (Coins)** -> confirm receipt of a public `Queue ID` and a 6-character unambiguous `Job PIN` (`0, O, 1, I, L` excluded).
3. **Kiosk POS Privacy & Masked Alphanumeric PIN Pad (`kiosk-ui` in `F11` Laptop Widescreen)**:
   - Open `http://127.0.0.1:5174` (`F11`). Confirm widescreen split POS layout matching `POS-01` with zero scrollbars and ONLY `Queue ID`s shown.
   - Open **Pay with Coins (Enter PIN)** -> try typing `Q105` -> confirm rejection. Enter 5 wrong PINs -> confirm 60-second lockout (`POS-03`).
4. **Simulated Coin Insertion, Excess Credit & Maintenance Alerts**:
   - Insert simulated coins via `DevSimulatorBar` (`POS-04`) -> confirm excess credit flow (`POS-05`) and test `Paper Jam` / `Local Coin-Only Mode` alerts (`POS-06`).
5. **Operator Dynamic Rate Update & Offline Check**:
   - Update B&W rate and `supports_color` in `/operator` (`PC-05` / `MOB-05`) -> confirm instant sync across Website and Kiosk, and verify 100% intact fonts/icons/PDF parsing with Wi-Fi disconnected.
