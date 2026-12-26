import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDbPath } from "@/lib/backup";
import { encryptBackupBuffer } from "@/lib/cryptoBackup";
import fs from "fs";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  try {
    const body = await req.json();
    const password = String(body?.password || "");
    if (password.length < 6) {
      return NextResponse.json({ ok: false, error: "A senha precisa ter pelo menos 6 caracteres." }, { status: 400 });
    }
    const dbPath = getDbPath();
    if (!fs.existsSync(dbPath)) {
      return NextResponse.json({ ok: false, error: "Banco de dados não encontrado." }, { status: 404 });
    }
    const raw = fs.readFileSync(dbPath);
    const enc = encryptBackupBuffer(raw, password);
    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(new Uint8Array(enc), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="kash-${dateStamp}.kash.enc"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Erro ao criptografar backup." }, { status: 500 });
  }
}
