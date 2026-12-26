#!/usr/bin/env bash
set -e
export DIR="/home/kleber/Área de trabalho/Kash"
cd "$DIR"

export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

# Garante envio para a sessão gráfica do Linux Mint quando chamado via cron
export DISPLAY="${DISPLAY:-:0}"
export DBUS_SESSION_BUS_ADDRESS="${DBUS_SESSION_BUS_ADDRESS:-unix:path=/run/user/$(id -u)/bus}"

node "$DIR/scripts/notificar-kash.mjs"
