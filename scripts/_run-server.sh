#!/usr/bin/env bash
set -u
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DIR" || exit 1

export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

if [ ! -f .next/BUILD_ID ]; then
  echo "Compilando Kash pela primeira vez..."
  npm run build
fi

npm run start
STATUS=$?

if [ -t 0 ]; then
  echo
  echo "Servidor encerrado (código $STATUS). Pressione Enter para fechar."
  read -r
fi
