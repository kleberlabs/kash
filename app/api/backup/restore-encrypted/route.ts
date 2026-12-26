import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDbPath } from "@/lib/backup";
import { decryptBackupBuffer } from "@/lib/cryptoBackup";
import fs from "fs";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  try {
    const form = await req.formData();
    const file = form.get("file");
    const password = String(form.get("password") || "");
    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: "Envie um arquivo .kash.enc." }, { status: 400 });
    }
    if (!password) {
      return NextResponse.json({ ok: false, error: "Informe a senha do backup." }, { status: 400 });
    }
    const encBuf = Buffer.from(await file.arrayBuffer());
    const plain = decryptBackupBuffer(encBuf, password);
    if (plain.length < 100 || plain.subarray(0, 16).toString("utf8") !== "SQLite format 3\0") {
      return NextResponse.json({ ok: false, error: "Conteúdo descriptografado não é um banco SQLite válido." }, { status: 400 });
    }
    const db = getDbPath();
    const safe = db + ".before-restore-" + Date.now();
    if (fs.existsSync(db)) fs.copyFileSync(db, safe);
    const tmp = db + ".restore-tmp";
    fs.writeFileSync(tmp, plain);
    fs.renameSync(tmp, db);
    return NextResponse.json({ ok: true, message: `Backup criptografado restaurado com sucesso. Cópia anterior salva em ${safe}. Recarregue a página.` });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message || "Falha ao restaurar backup criptografado." }, { status: 400 });
  }
}
