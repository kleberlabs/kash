import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseStatement, normImport, parseAmount, parseDate } from "@/lib/importParse";
import { findRuleMatch } from "@/lib/categorize";
import fs from "fs";
import path from "path";
import { revalidatePath } from "next/cache";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const dir = path.join(process.env.HOME || "/home/kleber", "Downloads");
  if (!fs.existsSync(dir)) return NextResponse.json({ ok: true, files: 0, imported: 0, note: "Pasta Downloads não encontrada." });
  const seenPath = path.join(process.cwd(), "data", "downloads-seen.json");
  let seen: Record<string, number> = {};
  try { seen = JSON.parse(fs.readFileSync(seenPath, "utf8")); } catch {}
  const files = fs.readdirSync(dir).filter(f => /\.(csv|ofx|qfx)$/i.test(f)).sort();
  const [accounts, categories, rules, existing] = await Promise.all([
    prisma.account.findMany({ where: { householdId: hh.id } }),
    prisma.category.findMany({ where: { householdId: hh.id } }),
    prisma.categoryRule.findMany({ where: { householdId: hh.id } }),
    prisma.transaction.findMany({ where: { householdId: hh.id }, select: { date: true, amount: true, description: true } }),
  ]);
  const keys = new Set(existing.map(t => `${new Date(t.date).toISOString().slice(0,10)}|${t.amount.toFixed(2)}|${normImport(t.description)}`));
  let processed = 0, imported = 0;
  const notes: string[] = [];
  for (const f of files) {
    const fp = path.join(dir, f);
    const st = fs.statSync(fp);
    if (seen[f] === st.mtimeMs) continue; // já processado e não modificado
    let text: string;
    try { text = fs.readFileSync(fp, "utf8"); } catch { continue; }
    const rows = parseStatement(text);
    let fileImported = 0;
    for (const r of rows) {
      const amount = parseAmount(r.valor);
      if (!amount) continue;
      const typeRaw = String(r.tipo || "EXPENSE").toUpperCase();
      const type = typeRaw.includes("RECE") || typeRaw.includes("INCOME") ? "INCOME" : typeRaw.includes("TRANSF") ? "TRANSFER" : "EXPENSE";
      const description = String(r.descricao || "Importado").slice(0, 120);
      const date = parseDate(r.data);
      const key = `${date.toISOString().slice(0,10)}|${amount.toFixed(2)}|${normImport(description)}`;
      if (keys.has(key)) continue;
      const account = accounts.find(a => a.name.toLowerCase() === r.conta.toLowerCase()) || accounts.find(a => a.type === "CHECKING") || accounts[0];
      if (!account) break;
      const category = categories.find(c => c.name.toLowerCase() === r.categoria.toLowerCase())
        || categories.find(c => c.id === findRuleMatch(description, rules, type)?.categoryId)
        || null;
      await prisma.transaction.create({ data: {
        householdId: hh.id, accountId: account.id, categoryId: type === "TRANSFER" ? null : category?.id || null,
        createdById: user.id, paidById: user.id, type, scope: "PERSONAL", amount, description, date, splitMode: "EQUAL",
        notes: `Importado de Downloads/${f}`,
      }});
      keys.add(key); imported++; fileImported++;
    }
    seen[f] = st.mtimeMs; processed++;
    notes.push(`${f}: ${fileImported} novo(s)`);
  }
  fs.mkdirSync(path.dirname(seenPath), { recursive: true });
  fs.writeFileSync(seenPath, JSON.stringify(seen, null, 2));
  if (imported > 0) { revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/import"); }
  return NextResponse.json({ ok: true, files: processed, imported, notes });
}
