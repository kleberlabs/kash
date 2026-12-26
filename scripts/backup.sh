#!/usr/bin/env bash
set -e
DIR="/home/kleber/Área de trabalho/Kash"
DB="$DIR/prisma/dev.db"
OUTDIR="$HOME/Backups/kash"
mkdir -p "$OUTDIR"
STAMP=$(date +%F_%H-%M-%S)
cp "$DB" "$OUTDIR/kash-$STAMP.db"
echo "Backup criado: $OUTDIR/kash-$STAMP.db"
