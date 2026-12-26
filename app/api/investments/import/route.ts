import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normText } from "@/lib/categorize";
import { revalidatePath } from "next/cache";

function num(v: string) {
  const s = String(v || "0").trim().replace(/[R$\s]/g, "");
  return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s) || 0;
}
function dt(v: string) {
  const s = String(v || "").trim();
  let d: Date;
  if (/^\d{8}$/.test(s)) d = new Date(`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T12:00:00`);
  else if (/^\d{2}\/\d{2}\/\d{4}/.test(s)) { const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/)!; d = new Date(`${m[3]}-${m[2]}-${m[1]}T12:00:00`); }
  else d = new Date(s);
  return isNaN(d.getTime()) ? new Date() : d;
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const body = await req.json();
  const rows = Array.isArray(body.rows) ? body.rows : [];
  const assets = await prisma.investmentAsset.findMany({ where: { householdId: hh.id } });
  const existing = await prisma.investmentMovement.findMany({ where: { householdId: hh.id }, select: { date: true, total: true, quantity: true, type: true, asset: { select: { ticker: true } } } });
  const seen = new Set(existing.map(m => `${new Date(m.date).toISOString().slice(0,10)}|${m.asset.ticker}|${m.type}|${m.total.toFixed(2)}|${m.quantity.toFixed(6)}`));
  let created = 0, duplicates = 0, skipped = 0;
  for (const r of rows) {
    const ticker = String(r.ticker || "").trim().toUpperCase();
    const asset = assets.find(a => a.ticker === ticker);
    if (!asset) { skipped++; continue; }
    const type = String(r.type || "BUY").toUpperCase();
    if (!["BUY", "SELL", "DIVIDEND"].includes(type)) { skipped++; continue; }
    const date = dt(r.date);
    const quantity = num(r.quantity);
    const price = num(r.price);
    const total = type === "DIVIDEND" ? num(r.total) : (quantity * price || num(r.total));
    if (total <= 0) { skipped++; continue; }
    const key = `${date.toISOString().slice(0,10)}|${ticker}|${type}|${total.toFixed(2)}|${quantity.toFixed(6)}`;
    if (seen.has(key)) { duplicates++; continue; }
    seen.add(key);
    await prisma.investmentMovement.create({ data: {
      householdId: hh.id, assetId: asset.id, type, quantity: type === "DIVIDEND" ? 0 : quantity, price, total, date,
      notes: String(r.notes || "") || "Importado CSV",
    }});
    created++;
  }
  revalidatePath("/investments");
  return NextResponse.json({ ok: true, created, duplicates, skipped });
}
