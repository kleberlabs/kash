import { prisma } from "./db";
import { monthKey } from "./format";

export async function getHouseholdOrThrow(userId: string) {
  const m = await prisma.householdMember.findFirst({ where: { userId }, include: { household: true } });
  if (!m) throw new Error("Household não encontrado. Rode o seed.");
  return m.household;
}

export async function getDashboardData(householdId: string, month: string) {
  const [year, mon] = month.split("-").map(Number);
  const start = new Date(year, mon - 1, 1);
  const end = new Date(year, mon, 0, 23, 59, 59);
  const [accounts, categories, members, transactions, budgets] = await Promise.all([
    prisma.account.findMany({ where: { householdId, isActive: true }, orderBy: { createdAt: "asc" } }),
    prisma.category.findMany({ where: { householdId }, orderBy: { name: "asc" } }),
    prisma.householdMember.findMany({ where: { householdId }, include: { user: true } }),
    prisma.transaction.findMany({
      where: { householdId, date: { gte: start, lte: end } },
      include: { category: true, account: true, paidBy: true, splits: true, transferTo: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.budget.findMany({ where: { householdId, month }, include: { category: true } }),
  ]);

  const allTx = await prisma.transaction.findMany({ where: { householdId }, include: { splits: true } });
  const balances = accounts.map(a => {
    let bal = a.initialBalance;
    for (const t of allTx) {
      if (t.accountId === a.id) {
        if (t.type === "INCOME") bal += t.amount;
        if (t.type === "EXPENSE") bal -= t.amount;
        if (t.type === "TRANSFER") bal -= t.amount;
      }
      if (t.transferToId === a.id && t.type === "TRANSFER") bal += t.amount;
    }
    return { ...a, balance: bal };
  });

  const income = transactions.filter(t => t.type === "INCOME").reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter(t => t.type === "EXPENSE").reduce((s, t) => s + t.amount, 0);
  const byCategory: Record<string, { name: string; value: number; color: string }> = {};
  for (const t of transactions.filter(t => t.type === "EXPENSE")) {
    const key = t.categoryId || "sem";
    if (!byCategory[key]) byCategory[key] = { name: t.category?.name || "Sem categoria", value: 0, color: t.category?.color || "#94a3b8" };
    byCategory[key].value += t.amount;
  }
  return { accounts: balances, categories, members, transactions, budgets, income, expense, net: income - expense, byCategory: Object.values(byCategory).sort((a,b)=>b.value-a.value), month };
}

export function getCurrentMonth() { return monthKey(new Date()); }
