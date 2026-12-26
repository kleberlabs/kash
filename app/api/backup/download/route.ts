import { NextResponse } from "next/server";
import fs from "fs";
import { getCurrentUser } from "@/lib/auth";
import { getDbPath } from "@/lib/backup";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const db = getDbPath();
  if (!fs.existsSync(db)) return new NextResponse("DB not found", { status: 404 });
  const buf = fs.readFileSync(db);
  const name = `kash-backup-${new Date().toISOString().slice(0,10)}.db`;
  return new NextResponse(buf, { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename=${name}` } });
}
