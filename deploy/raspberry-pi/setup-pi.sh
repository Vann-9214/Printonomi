#!/usr/bin/env bash
# =============================================================================
# Printonomi Raspberry Pi Setup Script (Raspberry Pi OS Bookworm / Trixie)
# Sets up:
#   1. Wi-Fi Access Point ("Printonomi-Kiosk" on 192.168.4.1/24 via NetworkManager)
#   2. Captive Portal DNS + Nginx HTTP Redirect (auto-pops sign-in on phones)
#   3. mDNS hostname (http://printonomi.local)
#   4. FastAPI + SQLite WAL systemd service with RAM-disk staging (/run/printonomi-staging)
#
# Usage:
#   sudo WIFI_SSID="Printonomi-Kiosk" WIFI_PASSWORD="" APP_USER="$USER" bash deploy/raspberry-pi/setup-pi.sh
# =============================================================================
set -euo pipefail
trap '' HUP

if [[ "${EUID}" -ne 0 ]]; then
  echo "Please run as root: sudo bash deploy/raspberry-pi/setup-pi.sh"
  exit 1
fi

APP_DIR="${APP_DIR:-/opt/printonomi}"
APP_USER="${APP_USER:-${SUDO_USER:-pi}}"
WIFI_SSID="${WIFI_SSID:-Printonomi-Kiosk}"
WIFI_PASSWORD="${WIFI_PASSWORD:-}"
WIFI_IFACE="${WIFI_IFACE:-wlan0}"
AP_CON_NAME="printonomi-ap"

echo "==> [1/6] Installing system dependencies (Python, Nginx, Avahi, NetworkManager)..."
apt-get update -y
apt-get install -y python3 python3-venv python3-pip nginx avahi-daemon network-manager dnsmasq-base

echo "==> [2/6] Setting hostname to 'printonomi' for http://printonomi.local..."
hostnamectl set-hostname printonomi || true
systemctl enable --now avahi-daemon

echo "==> [3/6] Installing Python backend virtual environment in ${APP_DIR}/backend/.venv..."
mkdir -p "${APP_DIR}/backend/data"
chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}"
sudo -u "${APP_USER}" python3 -m venv "${APP_DIR}/backend/.venv"
sudo -u "${APP_USER}" "${APP_DIR}/backend/.venv/bin/pip" install --upgrade pip
sudo -u "${APP_USER}" "${APP_DIR}/backend/.venv/bin/pip" install -r "${APP_DIR}/backend/requirements.txt"

if [[ ! -f "${APP_DIR}/web-ui/dist/index.html" ]]; then
  echo "==> web-ui/dist not found; attempting local npm build on Pi..."
  if command -v npm >/dev/null 2>&1; then
    (cd "${APP_DIR}/web-ui" && sudo -u "${APP_USER}" npm install && sudo -u "${APP_USER}" npm run build)
    (cd "${APP_DIR}/kiosk-ui" && sudo -u "${APP_USER}" npm install && sudo -u "${APP_USER}" npm run build)
  else
    echo "WARNING: web-ui/dist is missing and npm is not installed on Pi."
    echo "Build on your PC first using deploy/raspberry-pi/deploy-from-pc.ps1!"
  fi
fi

echo "==> [4/6] Configuring systemd service (printonomi.service)..."
sed "s/^User=.*/User=${APP_USER}/" "${APP_DIR}/deploy/raspberry-pi/printonomi.service" \
  > /etc/systemd/system/printonomi.service
systemctl daemon-reload
systemctl enable --now printonomi.service

echo "==> [5/6] Configuring Nginx reverse proxy + captive portal probes..."
cp "${APP_DIR}/deploy/raspberry-pi/nginx-printonomi.conf" /etc/nginx/sites-available/printonomi
rm -f /etc/nginx/sites-enabled/default
ln -sf /etc/nginx/sites-available/printonomi /etc/nginx/sites-enabled/printonomi
nginx -t
systemctl enable --now nginx
systemctl reload nginx

echo "==> [6/6] Configuring Raspberry Pi Wi-Fi Access Point (${WIFI_SSID}) + Captive Portal DNS..."
mkdir -p /etc/NetworkManager/dnsmasq-shared.d
cp "${APP_DIR}/deploy/raspberry-pi/dnsmasq-captive.conf" \
  /etc/NetworkManager/dnsmasq-shared.d/printonomi-captive.conf

# Remove previous Printonomi AP profile if re-running setup
nmcli connection delete "${AP_CON_NAME}" >/dev/null 2>&1 || true

nmcli connection add \
  type wifi \
  ifname "${WIFI_IFACE}" \
  con-name "${AP_CON_NAME}" \
  autoconnect yes \
  ssid "${WIFI_SSID}"

nmcli connection modify "${AP_CON_NAME}" \
  802-11-wireless.mode ap \
  802-11-wireless.band bg \
  connection.autoconnect-priority 100 \
  ipv4.method shared \
  ipv4.addresses 192.168.4.1/24

if [[ -n "${WIFI_PASSWORD}" ]]; then
  echo "    Securing Wi-Fi hotspot with WPA2-PSK..."
  nmcli connection modify "${AP_CON_NAME}" \
    wifi-sec.key-mgmt wpa-psk \
    wifi-sec.psk "${WIFI_PASSWORD}"
else
  echo "    Configuring open walk-in kiosk Wi-Fi hotspot (captive portal style)..."
fi

echo "==> Bringing up ${WIFI_SSID} Access Point now (your home-Wi-Fi SSH session will disconnect here)..."
nmcli connection up "${AP_CON_NAME}"

echo ""
echo "=================================================================="
echo " Printonomi Raspberry Pi Setup Complete!"
echo "=================================================================="
echo " Wi-Fi SSID      : ${WIFI_SSID}"
echo " Portal URL      : http://192.168.4.1  (or http://printonomi.local)"
echo " Kiosk Local URL : http://127.0.0.1:8000/kiosk  (loopback-only)"
echo " Service Status  : sudo systemctl status printonomi"
echo "=================================================================="
