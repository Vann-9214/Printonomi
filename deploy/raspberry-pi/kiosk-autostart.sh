#!/usr/bin/env bash
# Launches Printonomi Kiosk POS full-screen on the Raspberry Pi's connected display.
# Restricts access strictly to loopback 127.0.0.1:8000/kiosk.
set -euo pipefail

# Wait for local Printonomi server to become healthy
until curl -fsS http://127.0.0.1:8000/api/health >/dev/null 2>&1; do
  sleep 1
done

BROWSER="$(command -v chromium-browser || command -v chromium)"
exec "${BROWSER}" \
  --kiosk \
  --incognito \
  --noerrdialogs \
  --disable-infobars \
  --disable-session-crashed-bubble \
  --disable-translate \
  --no-first-run \
  --overscroll-history-navigation=0 \
  --check-for-update-interval=31536000 \
  http://127.0.0.1:8000/kiosk
