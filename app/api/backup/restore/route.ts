import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDbPath } from "@/lib/backup";
import fs from "fs";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ ok:false, error:"Envie um arquivo .db" });
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length < 100 || buf.slice(0,16).toString("utf8") !== "SQLite format 3\0") {
    return NextResponse.json({ ok:false, error:"Arquivo inválido (não é um banco SQLite do Kash)." });
  }
  const db = getDbPath();
  const safe = db + ".before-restore-" + Date.now();
  if (fs.existsSync(db)) fs.copyFileSync(db, safe);
  const tmp = db + ".restore-tmp";
  fs.writeFileSync(tmp, buf);
  fs.renameSync(tmp, db);
  return NextResponse.json({ ok:true, message:`Banco restaurado. Cópia de segurança do anterior salva em ${safe}. Recarregue a página.` });
}
