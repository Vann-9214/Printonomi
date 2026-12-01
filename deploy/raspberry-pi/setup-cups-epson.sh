#!/usr/bin/env bash
# =============================================================================
# Printonomi CUPS + Epson L3210 Setup Script (Raspberry Pi OS Debian 13 arm64)
# Installs CUPS + ARM64 Epson ESC/P-R driver, opens CUPS Admin on port 631,
# registers connected USB Epson printer if detected, and switches Printonomi to
# automatic CUPS printing.
# =============================================================================
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Please run as root: sudo bash /opt/printonomi/deploy/raspberry-pi/setup-cups-epson.sh"
  exit 1
fi

APP_USER="${APP_USER:-${SUDO_USER:-pi}}"
PRINTER_NAME="${PRINTER_NAME:-Epson_L3210}"
SERVICE_FILE="/etc/systemd/system/printonomi.service"

echo "==> [1/5] Installing CUPS and ARM64 Epson ESC/P-R + Gutenprint drivers..."
apt-get update -y
apt-get install -y cups printer-driver-escpr printer-driver-gutenprint usbutils

echo "==> [2/5] Enabling CUPS service & granting lpadmin to '${APP_USER}'..."
usermod -aG lpadmin "${APP_USER}"
systemctl enable --now cups
cupsctl --remote-admin --remote-any --share-printers
systemctl restart cups

echo "==> [3/5] Scanning USB devices for Epson L3210..."
lsusb | grep -i epson || echo "    (No Epson USB device detected yet — make sure the white USB cable is plugged in & printer is ON.)"

USB_URI="$(lpinfo -v 2>/dev/null | awk '/usb:\/\/EPSON|usb:\/\/Epson/ {print $2; exit}' || true)"
if [[ -n "${USB_URI}" ]]; then
  echo "    Found Epson USB URI: ${USB_URI}"
  PPD_MODEL="$(lpinfo -m 2>/dev/null | awk 'tolower($0) ~ /l3210|l3110|l3250/ {print $1; exit}' || true)"
  if [[ -z "${PPD_MODEL}" ]]; then
    PPD_MODEL="$(lpinfo -m 2>/dev/null | awk 'tolower($0) ~ /ecotank|escpr/ {print $1; exit}' || true)"
  fi
  if [[ -n "${PPD_MODEL}" ]]; then
    echo "    Registering CUPS queue '${PRINTER_NAME}' with driver '${PPD_MODEL}'..."
    lpadmin -p "${PRINTER_NAME}" -E -v "${USB_URI}" -m "${PPD_MODEL}"
  else
    echo "    Registering CUPS queue '${PRINTER_NAME}' with driverless/everywhere fallback..."
    lpadmin -p "${PRINTER_NAME}" -E -v "${USB_URI}" -m everywhere || true
  fi
  lpadmin -d "${PRINTER_NAME}" || lpoptions -d "${PRINTER_NAME}" || true
else
  echo "    Skipped auto-registration (plug in Epson L3210 via USB and add it at http://192.168.4.1:631)."
fi

echo "==> [4/5] Enabling PRINTONOMI_PRINTER_BACKEND=cups via systemd drop-in..."
mkdir -p /etc/systemd/system/printonomi.service.d
cat > /etc/systemd/system/printonomi.service.d/cups.conf <<EOF
[Service]
Environment=PRINTONOMI_PRINTER_BACKEND=cups
Environment=PRINTONOMI_CUPS_PRINTER=${PRINTER_NAME}
EOF

echo "==> [5/5] Restarting Printonomi server..."
systemctl daemon-reload
systemctl restart printonomi.service

echo ""
echo "=================================================================="
echo " CUPS + Epson L3210 Setup Complete!"
echo "=================================================================="
echo " Active Printers : $(lpstat -p 2>/dev/null || echo 'None registered yet')"
echo " Default Printer : $(lpstat -d 2>/dev/null || echo 'Not set yet')"
echo " CUPS Web Admin  : http://192.168.4.1:631  (login: ${APP_USER})"
echo " Test CLI Print  : lp -d ${PRINTER_NAME} /usr/share/cups/data/testprint"
echo "=================================================================="
