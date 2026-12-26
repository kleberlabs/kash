#!/usr/bin/env bash
set -e
DIR="/home/kleber/Área de trabalho/Kash"
DB="$DIR/prisma/dev.db"
OUTDIR="$HOME/Backups/kash"
mkdir -p "$OUTDIR"
STAMP=$(date +%F_%H-%M-%S)
# Use SQLite online backup API when sqlite3 is available, else cp (app should be closed/steady)
if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB" ".backup '$OUTDIR/kash-$STAMP.db'"
else
  cp "$DB" "$OUTDIR/kash-$STAMP.db"
fi
# retention: keep last 30 backups
find "$OUTDIR" -maxdepth 1 -name 'kash-*.db' -printf '%T@ %p\n' | sort -rn | tail -n +31 | cut -d' ' -f2- | while read -r old; do rm -f "$old"; done
echo "Backup automático criado: $OUTDIR/kash-$STAMP.db"
