import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

function norm(s: string) { return (s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9 ]/g,"").trim(); }
function parseAmount(v: string) {
  const raw = String(v||"").trim();
  if (/^-?\d+\.\d{1,2}$/.test(raw)) return Math.abs(Number(raw)); // OFX
  return Math.abs(Number(raw.replace(/\./g,"").replace(",",".")));
}
function parseDate(v: string) {
  const s = String(v||"").trim();
  if (/^\d{8}$/.test(s)) return new Date(`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T12:00:00`); // OFX
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return new Date(s.slice(0,10)+"T12:00:00");
  const m = s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
  if (m) return new Date(`${m[3]}-${m[2]}-${m[1]}T12:00:00`);
  const d = new Date(s); return isNaN(d.getTime()) ? new Date() : d;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const body = await req.json();
  const rows = Array.isArray(body.rows) ? body.rows : [];
  const accounts = await prisma.account.findMany({ where: { householdId: hh.id } });
  const categories = await prisma.category.findMany({ where: { householdId: hh.id } });
  const existing = await prisma.transaction.findMany({ where: { householdId: hh.id }, select: { date: true, amount: true, description: true } });
  const keys = new Set(existing.map(t => `${t.date.toISOString().slice(0,10)}|${t.amount.toFixed(2)}|${norm(t.description)}`));
  let imported = 0;
  for (const r of rows) {
    const amount = parseAmount(r.valor);
    if (!amount) continue;
    const typeRaw = String(r.tipo || "EXPENSE").toUpperCase();
    const type = typeRaw.includes("RECE") || typeRaw.includes("INCOME") ? "INCOME" : typeRaw.includes("TRANSF") ? "TRANSFER" : "EXPENSE";
    const description = String(r.descricao || "Importado").slice(0,120);
    const date = parseDate(r.data);
    const key = `${date.toISOString().slice(0,10)}|${amount.toFixed(2)}|${norm(description)}`;
    if (keys.has(key)) continue;
    const account = accounts.find(a => a.name.toLowerCase() === String(r.conta||"").toLowerCase()) || accounts[0];
    const category = categories.find(c => c.name.toLowerCase() === String(r.categoria||"").toLowerCase()) || null;
    await prisma.transaction.create({ data: { householdId: hh.id, accountId: account.id, categoryId: type==="TRANSFER"?null:(category?.id||null), createdById: user.id, paidById: user.id, type, scope: "PERSONAL", amount, description, date, splitMode: "EQUAL" } });
    keys.add(key);
    imported++;
  }
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/import");
  return NextResponse.json({ ok: true, imported });
}
