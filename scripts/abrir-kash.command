#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DIR"

export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

if [ ! -f .next/BUILD_ID ]; then
  npm run build
fi

if ! curl -fsS http://localhost:3000/login >/dev/null 2>&1; then
  nohup npm run start > /tmp/kash-server.log 2>&1 &
  for i in $(seq 1 30); do
    if curl -fsS http://localhost:3000/login >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi

open "http://localhost:3000"
