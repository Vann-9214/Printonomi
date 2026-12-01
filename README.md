# Printonomi — Self-Service Campus Printing Kiosk

An offline-first, Raspberry Pi–powered self-service printing kiosk with an adaptive Customer/Operator Website (`/web-ui`), a loopback-isolated Touchscreen Kiosk POS (`/kiosk-ui`), an authoritative FastAPI + SQLite WAL server (`/backend`), and a static **Cloud Portfolio Demo Mode** deployable to Vercel or Netlify.

---

## Repository Structure

```text
Printonomi/
├── design/                     # Approved FigCraft UI blueprint (04 • Soft Sky Studio)
├── shared/
│   ├── design-tokens.css       # 3-layer CSS design tokens (Web & Kiosk calibration)
│   └── contracts/types.ts      # Shared TypeScript DTO contracts
├── backend/                    # Authoritative Python FastAPI + SQLite WAL server
├── web-ui/                     # Adaptive PC + Mobile Website (Pi mode & Cloud Portfolio Demo)
├── kiosk-ui/                   # Loopback-only widescreen Kiosk POS Touchscreen UI
├── deploy/raspberry-pi/        # Pi Wi-Fi hotspot, captive portal, Nginx & systemd scripts
├── vercel.json                 # 1-click Cloud Portfolio Demo deploy (Vercel)
└── netlify.toml                # 1-click Cloud Portfolio Demo deploy (Netlify)
```

---

## 1. Deploy the Cloud Portfolio Website (Vercel / Netlify)

The Cloud Portfolio build compiles `/web-ui` with `VITE_DEMO_MODE=true` (`npm run build:cloud`), enabling an in-browser simulated Pi server so anyone visiting your portfolio link can test:
- Local Student & Operator sign-in (`juan@student.edu.ph` / `printonomi123`, `admin@printonomi.local` / `admin1234`) or Guest Mode
- Client-side PDF upload + 1-click Sample 6-Page PDF preview with per-page B&W / Color pricing
- Walk-In Coin Tickets (2-minute timer) & Online E-Wallet sandbox checkout
- Private **My Jobs** inventory vs. sanitized public **Live Queue**
- Interactive **Kiosk POS Touchscreen Preview** (`/kiosk-preview`) with the 31-key masked PIN pad and simulated coin slot

### Deploy to Vercel
1. Push this repo to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import your repository — `vercel.json` is already configured automatically!
3. Click **Deploy**.

### Deploy to Netlify
1. Import your GitHub repository in Netlify — `netlify.toml` is already configured automatically!
2. Click **Deploy site**.

### Test Cloud Demo Locally
```powershell
cd web-ui
npm install
npm run dev:cloud
```

---

## 2. Deploy to Your Raspberry Pi (Wi-Fi Hotspot + Captive Portal)

See the full guide in [`deploy/raspberry-pi/README.md`](deploy/raspberry-pi/README.md).

Quick start from Windows PC:
```powershell
.\deploy\raspberry-pi\deploy-from-pc.ps1 -PiHost "192.168.1.50" -PiUser "pi"
```
Then on the Raspberry Pi:
```bash
sudo APP_USER=pi bash /opt/printonomi/deploy/raspberry-pi/setup-pi.sh
```
Phones connecting to the **`Printonomi-Kiosk`** Wi-Fi automatically get the captive portal sign-in popup (or open `http://192.168.4.1` / `http://printonomi.local`).

---

## 3. Run Locally on PC (Full Stack Dev)

```powershell
# Terminal 1 — FastAPI + SQLite WAL Server (:8000)
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Customer / Operator Website (:5173)
cd web-ui
npm install
npm run dev

# Terminal 3 — Kiosk POS Touchscreen (:5174)
cd kiosk-ui
npm install
npm run dev
```

Default local Operator login: `admin@printonomi.local` / `admin1234`.
