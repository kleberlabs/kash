import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { ATTACH_DIR } from "@/lib/attachments";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const form = await req.formData();
  const transactionId = String(form.get("transactionId") || "");
  const file = form.get("file");
  const tx = await prisma.transaction.findFirst({ where: { id: transactionId, householdId: hh.id } });
  if (!tx) return NextResponse.json({ ok: false, error: "Transação não encontrada." });
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "Envie um arquivo." });
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ ok: false, error: "Arquivo acima de 10 MB." });
  const allowed = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
  if (!allowed.includes(file.type)) return NextResponse.json({ ok: false, error: "Aceito: PDF, PNG, JPG ou WEBP." });
  fs.mkdirSync(ATTACH_DIR, { recursive: true });
  const storedName = randomUUID() + path.extname(file.name || ".bin");
  const buf = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(ATTACH_DIR, storedName), buf);
  const att = await prisma.attachment.create({ data: {
    householdId: hh.id, transactionId, filename: file.name.slice(0, 160), storedName, mime: file.type, size: buf.length,
  }});
  revalidatePath("/transactions");
  return NextResponse.json({ ok: true, attachment: att });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const { id } = await req.json();
  const att = await prisma.attachment.findFirst({ where: { id, householdId: hh.id } });
  if (!att) return NextResponse.json({ ok: false });
  const p = path.join(ATTACH_DIR, att.storedName);
  if (fs.existsSync(p)) fs.unlinkSync(p);
  await prisma.attachment.delete({ where: { id } });
  revalidatePath("/transactions");
  return NextResponse.json({ ok: true });
}
