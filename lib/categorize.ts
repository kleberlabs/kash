import { prisma } from "./db";

export function normText(s: string) {
  return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

const STOP = new Set(["de","do","da","dos","das","no","na","em","com","por","para","o","a","os","as","e","ou","um","uma","r","px","cartao","conta","pagamento","compra","lancamento","parcela"]);

export function extractKeyword(description: string): string | null {
  const words = normText(description).split(" ").filter(w => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));
  if (words.length === 0) return null;
  // prefer the first distinctive token; keep up to 2 words if short
  return words[0];
}

export function findRuleMatch<T extends { keyword: string; categoryId: string; type: string }>(description: string, rules: T[], type?: string): T | null {
  const n = normText(description);
  const candidates = rules.filter(r => !type || r.type === type).sort((a, b) => b.keyword.length - a.keyword.length);
  return candidates.find(r => n.includes(normText(r.keyword))) || null;
}

export async function learnRule(householdId: string, description: string, categoryId: string | null, type: string) {
  if (!categoryId || type === "TRANSFER") return null;
  const keyword = extractKeyword(description);
  if (!keyword) return null;
  const existing = await prisma.categoryRule.findUnique({ where: { householdId_keyword_type: { householdId, keyword, type } } });
  if (existing) {
    return prisma.categoryRule.update({ where: { id: existing.id }, data: { categoryId, hits: { increment: 1 } } });
  }
  return prisma.categoryRule.create({ data: { householdId, keyword, categoryId, type, hits: 1 } });
}

export async function categorizeUncategorized(householdId: string) {
  const [rules, txs] = await Promise.all([
    prisma.categoryRule.findMany({ where: { householdId }, select: { id: true, keyword: true, categoryId: true, type: true } }),
    prisma.transaction.findMany({ where: { householdId, categoryId: null, type: { in: ["EXPENSE", "INCOME"] } } }),
  ]);
  let count = 0;
  for (const t of txs) {
    const m = findRuleMatch(t.description, rules, t.type);
    if (!m) continue;
    await prisma.transaction.update({ where: { id: t.id }, data: { categoryId: m.categoryId } });
    await prisma.categoryRule.update({ where: { id: m.id }, data: { hits: { increment: 1 } } });
    count++;
  }
  return count;
}
