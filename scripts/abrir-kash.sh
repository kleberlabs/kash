#!/usr/bin/env bash
set -e
export DIR="/home/kleber/Área de trabalho/Kash"
cd "$DIR"

# carrega nvm se existir (ambientes comuns)
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

if ! curl -fsS http://localhost:3000 >/dev/null 2>&1; then
  START_CMD='cd "$DIR" && if [ ! -f .next/BUILD_ID ]; then npm run build; fi && npm run start'
  if command -v x-terminal-emulator >/dev/null 2>&1; then
    x-terminal-emulator -T "Kash (servidor)" -e bash -lc "$START_CMD; echo; echo 'Servidor encerrado. Pressione Enter para fechar.'; read" &
  elif command -v gnome-terminal >/dev/null 2>&1; then
    gnome-terminal -- bash -lc "$START_CMD; echo; echo 'Servidor encerrado. Pressione Enter para fechar.'; read" &
  else
    nohup bash -lc "$START_CMD" > /tmp/kash-server.log 2>&1 &
  fi
  # aguarda subir
  for i in $(seq 1 30); do
    if curl -fsS http://localhost:3000 >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi

xdg-open "http://localhost:3000" >/dev/null 2>&1 || true
