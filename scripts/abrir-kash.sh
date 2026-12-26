#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DIR"

# carrega nvm se existir (ambientes comuns)
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

if ! curl -fsSL http://localhost:3000/login >/dev/null 2>&1; then
  RUNNER="$DIR/scripts/_run-server.sh"
  chmod +x "$RUNNER" 2>/dev/null || true
  if command -v gnome-terminal >/dev/null 2>&1; then
    gnome-terminal --title="Kash (servidor)" -- "$RUNNER" &
  elif command -v x-terminal-emulator >/dev/null 2>&1; then
    x-terminal-emulator -T "Kash (servidor)" -e "$RUNNER" &
  else
    nohup "$RUNNER" > /tmp/kash-server.log 2>&1 &
  fi
  # aguarda subir
  for i in $(seq 1 30); do
    if curl -fsSL http://localhost:3000/login >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi

xdg-open "http://localhost:3000" >/dev/null 2>&1 || true
