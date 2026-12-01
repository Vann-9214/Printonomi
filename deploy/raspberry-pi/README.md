# Raspberry Pi Hosting, Wi-Fi Hotspot & Captive Portal Guide

This folder contains everything needed to run **Printonomi** 100% offline on a **Raspberry Pi** (Pi 4B / Pi 5 / Pi 3B+ running **Raspberry Pi OS Bookworm or Trixie**) so anyone can connect to the Pi's Wi-Fi hotspot (`Printonomi-Kiosk`), get popped directly into the sign-in / guest website, upload PDFs, and print.

---

## Architecture on the Raspberry Pi

```text
Phone / Laptop (Wi-Fi: Printonomi-Kiosk)
   │  DNS wildcard (*. -> 192.168.4.1 via NetworkManager dnsmasq)
   ▼
Nginx (Port 80 — Captive Portal probes -> 302 http://192.168.4.1/)
   │  Blocks /kiosk & /api/kiosk from Wi-Fi clients (HTTP 403)
   ▼
FastAPI + Uvicorn (127.0.0.1:8000, systemd: printonomi.service)
   ├── /            -> Compiled static /web-ui SPA (100% offline fonts/icons/pdf.js)
   ├── /api/*       -> Local SQLite WAL DB (users, sessions, jobs, settings)
   ├── /ws/live     -> Real-time WebSocket updates
   └── /kiosk       -> Loopback-only /kiosk-ui for Pi touchscreen Chromium (--kiosk)
```

---

## Option A — Recommended: Build on Your PC & Deploy to Pi

Building Vite bundles on your PC is much faster than compiling Node on a Raspberry Pi.

1. Make sure your Raspberry Pi is reachable over SSH (via Ethernet or temporary Wi-Fi) and note its IP (e.g., `192.168.1.50`).
2. From the repo root on Windows PowerShell, run:
   ```powershell
   .\deploy\raspberry-pi\deploy-from-pc.ps1 -PiHost "192.168.1.50" -PiUser "pi"
   ```
3. SSH into your Pi and run the one-command installer:
   ```bash
   ssh pi@192.168.1.50
   sudo APP_USER=pi bash /opt/printonomi/deploy/raspberry-pi/setup-pi.sh
   ```
   *(Optional: pass `WIFI_PASSWORD="yourpassword"` if you want a WPA2 password instead of an open captive-portal hotspot, and update `PRINTONOMI_ADMIN_PASSWORD` inside `/etc/systemd/system/printonomi.service`.)*

---

## Option B — Clone Directly on the Raspberry Pi

If your Pi is plugged into Ethernet with internet:
```bash
sudo mkdir -p /opt/printonomi && sudo chown $USER:$USER /opt/printonomi
git clone <your-repo-url> /opt/printonomi
cd /opt/printonomi
sudo APP_USER=$USER bash deploy/raspberry-pi/setup-pi.sh
```

---

## Testing the Wi-Fi & Sign-In Flow

1. On your smartphone or laptop, connect to Wi-Fi **`Printonomi-Kiosk`**.
2. Your phone automatically detects the captive portal and prompts **"Sign in to network"** — tapping it opens the Printonomi Welcome screen (`Sign In`, `Create Account`, or `Continue as Guest`).
3. You can also open a browser directly to:
   - **`http://192.168.4.1`**
   - **`http://printonomi.local`**
4. To launch the Kiosk Touchscreen UI on the Pi's HDMI / LCD monitor:
   ```bash
   bash /opt/printonomi/deploy/raspberry-pi/kiosk-autostart.sh
   ```

---

## Useful Commands on the Pi

```bash
# Check server status & logs
sudo systemctl status printonomi
journalctl -u printonomi -f

# Check Wi-Fi Access Point status
nmcli device status
nmcli connection show printonomi-ap

# Change default Operator password (edit service file, then restart)
sudo nano /etc/systemd/system/printonomi.service
sudo systemctl daemon-reload && sudo systemctl restart printonomi
```
