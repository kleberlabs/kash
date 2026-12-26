#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DIR"

export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

if [ ! -f .next/BUILD_ID ]; then
  npm run build
fi

TAILSCALE_IP=""
if command -v tailscale >/dev/null 2>&1; then
  TAILSCALE_IP=$(tailscale ip -4 2>/dev/null | head -n 1 || true)
fi
LOCAL_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)

echo "=========================================="
echo " Kash iniciado em rede (porta 3000)"
echo " Local:     http://localhost:3000"
[ -n "$LOCAL_IP" ] && echo " Wi-Fi/LAN: http://${LOCAL_IP}:3000"
[ -n "$TAILSCALE_IP" ] && echo " Tailscale: http://${TAILSCALE_IP}:3000"
echo "=========================================="

npm run start:network
