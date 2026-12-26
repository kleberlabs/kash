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
  const sixAgo = new Date(year, mon - 6, 1);
  const [accounts, categories, members, transactions, budgets, allTx, recurring] = await Promise.all([
    prisma.account.findMany({ where: { householdId, isActive: true }, orderBy: { createdAt: "asc" } }),
    prisma.category.findMany({ where: { householdId }, orderBy: { name: "asc" } }),
    prisma.householdMember.findMany({ where: { householdId }, include: { user: true } }),
    prisma.transaction.findMany({
      where: { householdId, date: { gte: start, lte: end } },
      include: { category: true, account: true, paidBy: true, splits: true, transferTo: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.budget.findMany({ where: { householdId, month }, include: { category: true } }),
    prisma.transaction.findMany({ where: { householdId }, include: { splits: true } }),
    prisma.recurringRule.findMany({ where: { householdId, active: true }, include: { category: true, account: true }, orderBy: { dayOfMonth: "asc" } }),
  ]);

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

  // monthly evolution (last 6 months)
  const evolution: { month: string; label: string; income: number; expense: number; net: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(year, mon - 1 - i, 1);
    const mk = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    const ms = new Date(d.getFullYear(), d.getMonth(), 1);
    const me = new Date(d.getFullYear(), d.getMonth()+1, 0, 23,59,59);
    const mtx = allTx.filter(t => t.date >= ms && t.date <= me);
    const inc = mtx.filter(t=>t.type==="INCOME").reduce((s,t)=>s+t.amount,0);
    const exp = mtx.filter(t=>t.type==="EXPENSE").reduce((s,t)=>s+t.amount,0);
    evolution.push({ month: mk, label: d.toLocaleDateString("pt-BR",{month:"short"}).replace('.',''), income: inc, expense: exp, net: inc-exp });
  }

  // budget alerts
  const budgetRows = budgets.map(b => {
    const spent = transactions.filter(t => t.type==="EXPENSE" && t.categoryId===b.categoryId).reduce((s,t)=>s+t.amount,0);
    return { id: b.id, name: b.category.name, limit: b.limit, spent, pct: b.limit>0 ? (spent/b.limit)*100 : 0 };
  }).sort((a,b)=>b.pct-a.pct);

  // upcoming recurring in this month
  const today = new Date().getDate();
  const upcoming = recurring.map(r => ({ ...r, dueDay: r.dayOfMonth, isPast: r.dayOfMonth < today }));

  // recent large tx
  const topExpenses = [...transactions].filter(t=>t.type==="EXPENSE").sort((a,b)=>b.amount-a.amount).slice(0,5);

  // previous month category spend (for insights)
  const prevStart = new Date(year, mon - 2, 1);
  const prevEnd = new Date(year, mon - 1, 0, 23,59,59);
  const prevTx = allTx.filter(t => t.date >= prevStart && t.date <= prevEnd && t.type === "EXPENSE");
  const prevByCategory: Record<string, number> = {};
  for (const t of prevTx) {
    const name = (t as any).category?.name || categories.find(c=>c.id===t.categoryId)?.name || "Sem categoria";
    prevByCategory[name] = (prevByCategory[name] || 0) + t.amount;
  }

  return { accounts: balances, categories, members, transactions, budgets, income, expense, net: income - expense, byCategory: Object.values(byCategory).sort((a,b)=>b.value-a.value), month, evolution, budgetRows, upcoming, topExpenses, prevByCategory, allTxCount: allTx.length };
}

export function getCurrentMonth() { return monthKey(new Date()); }
