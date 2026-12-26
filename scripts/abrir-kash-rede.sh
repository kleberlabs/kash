#!/usr/bin/env bash
set -e
export DIR="/home/kleber/Área de trabalho/Kash"
cd "$DIR"

# carrega nvm se existir (ambientes comuns)
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

if [ ! -f .next/BUILD_ID ]; then
  echo "Build de produção não encontrado. Executando npm run build..."
  npm run build
fi

TAILSCALE_IP=""
if command -v tailscale >/dev/null 2>&1; then
  TAILSCALE_IP=$(tailscale ip -4 2>/dev/null | head -n 1 || true)
fi
LOCAL_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || true)

echo "=========================================="
echo " Kash iniciado em rede (porta 3000)"
echo " Local:     http://localhost:3000"
if [ -n "$LOCAL_IP" ]; then
  echo " Wi-Fi/LAN: http://${LOCAL_IP}:3000"
fi
if [ -n "$TAILSCALE_IP" ]; then
  echo " Tailscale: http://${TAILSCALE_IP}:3000"
else
  echo " Tailscale: não detectado (instale/ative para acesso fora de casa)"
fi
echo "=========================================="

npm run start:network
