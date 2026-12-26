import fs from "fs";
import os from "os";
import path from "path";

export function getDbPath() {
  const url = process.env.DATABASE_URL || "file:./dev.db";
  if (url.startsWith("file:")) {
    const p = url.slice("file:".length);
    return path.isAbsolute(p) ? p : path.join(process.cwd(), "prisma", p.replace(/^\.\//, ""));
  }
  return path.join(process.cwd(), "prisma", "dev.db");
}

export function ensureBackupDir() {
  const dir = path.join(os.homedir() || process.env.HOME || process.env.USERPROFILE || "/tmp", "Backups", "kash");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function makeBackup() {
  const db = getDbPath();
  if (!fs.existsSync(db)) throw new Error(`Banco não encontrado: ${db}`);
  const dir = ensureBackupDir();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const out = path.join(dir, `kash-${stamp}.db`);
  fs.copyFileSync(db, out);
  return { out, dir, db };
}
