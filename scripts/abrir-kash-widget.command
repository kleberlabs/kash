#!/usr/bin/env bash
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$DIR"

if ! curl -fsS http://localhost:3000/login >/dev/null 2>&1; then
  nohup npm run start > /tmp/kash-server.log 2>&1 &
  for i in $(seq 1 30); do
    if curl -fsS http://localhost:3000/login >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi

URL="http://localhost:3000/widget"
if [ -d "/Applications/Brave Browser.app" ]; then
  open -na "Brave Browser" --args --app="$URL" --window-size=420,680
elif [ -d "/Applications/Google Chrome.app" ]; then
  open -na "Google Chrome" --args --app="$URL" --window-size=420,680
else
  open "$URL"
fi
