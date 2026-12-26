#!/usr/bin/env bash
set -e
export DIR="/home/kleber/Área de trabalho/Kash"
cd "$DIR"

# Garante servidor ativo
if ! curl -fsS http://localhost:3000/login >/dev/null 2>&1; then
  bash "$DIR/scripts/abrir-kash.sh" >/dev/null 2>&1 &
  for i in $(seq 1 30); do
    if curl -fsS http://localhost:3000/login >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi

URL="http://localhost:3000/widget"
for BIN in brave-browser brave google-chrome chromium chromium-browser; do
  if command -v "$BIN" >/dev/null 2>&1; then
    nohup "$BIN" --app="$URL" --window-size=420,680 >/dev/null 2>&1 &
    exit 0
  fi
done

xdg-open "$URL" >/dev/null 2>&1 || true
