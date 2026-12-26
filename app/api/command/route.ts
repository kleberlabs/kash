import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseQuickPhrase } from "@/lib/quickAdd";
import { isQuestion, answerQuestion } from "@/lib/command";
import { monthKey, brl } from "@/lib/format";
import { revalidatePath } from "next/cache";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const body = await req.json();
  const phrase = String(body.phrase || "").trim();
  const month = String(body.month || monthKey(new Date()));
  if (!phrase) return NextResponse.json({ ok:false, error:"Digite um comando." });

  const [categories, accounts, allTx, budgets, recurring] = await Promise.all([
    prisma.category.findMany({ where: { householdId: hh.id }, select: { id: true, name: true, type: true } }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true }, select: { id: true, name: true, type: true, initialBalance: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id }, include: { category: true, account: true } }),
    prisma.budget.findMany({ where: { householdId: hh.id, month }, include: { category: true } }),
    prisma.recurringRule.findMany({ where: { householdId: hh.id, active: true } }),
  ]);

  const balances = accounts.map(a => {
    let bal = a.initialBalance;
    for (const t of allTx) {
      if (t.accountId === a.id) { if (t.type === "INCOME") bal += t.amount; if (t.type === "EXPENSE") bal -= t.amount; if (t.type === "TRANSFER") bal -= t.amount; }
      if (t.transferToId === a.id && t.type === "TRANSFER") bal += t.amount;
    }
    return { ...a, balance: bal };
  });
  const [y,mn] = month.split("-").map(Number);
  const start = new Date(y, mn-1, 1); const end = new Date(y, mn, 0, 23,59,59);
  const monthTx = allTx.filter(t => t.date >= start && t.date <= end);
  const income = monthTx.filter(t=>t.type==="INCOME").reduce((s,t)=>s+t.amount,0);
  const expense = monthTx.filter(t=>t.type==="EXPENSE").reduce((s,t)=>s+t.amount,0);
  const byCategoryMap: Record<string, {name:string; value:number}> = {};
  for (const t of monthTx.filter(t=>t.type==="EXPENSE")) {
    const name = t.category?.name || "Sem categoria";
    byCategoryMap[name] = { name, value: (byCategoryMap[name]?.value || 0) + t.amount };
  }
  const byCategory = Object.values(byCategoryMap).sort((a,b)=>b.value-a.value);
  const budgetRows = budgets.map(b => {
    const spent = monthTx.filter(t=>t.type==="EXPENSE" && t.categoryId===b.categoryId).reduce((s,t)=>s+t.amount,0);
    return { name: b.category.name, limit: b.limit, spent, pct: b.limit>0 ? (spent/b.limit)*100 : 0 };
  });

  if (isQuestion(phrase)) {
    const answer = answerQuestion(phrase, { month, income, expense, net: income-expense, accounts: balances, transactions: monthTx as any, byCategory, recurring: recurring as any, budgetRows, totalBalance: balances.reduce((s,a)=>s+a.balance,0) });
    return NextResponse.json({ ok:true, mode:"answer", answer });
  }

  const parsed = parseQuickPhrase(phrase, { categories, accounts });
  if (!parsed) {
    const answer = answerQuestion(phrase, { month, income, expense, net: income-expense, accounts: balances, transactions: monthTx as any, byCategory, recurring: recurring as any, budgetRows, totalBalance: balances.reduce((s,a)=>s+a.balance,0) });
    return NextResponse.json({ ok:true, mode:"answer", answer });
  }
  const accountId = parsed.accountId || accounts[0]?.id;
  if (!accountId) return NextResponse.json({ ok:false, error:"Nenhuma conta cadastrada." });
  const catName = categories.find(c=>c.id===parsed.categoryId)?.name;
  const accName = accounts.find(a=>a.id===accountId)?.name;

  // installment purchase: "geladeira 1200 em 10x nubank cartao"
  if ((parsed.installments || 1) > 1 && parsed.type === "EXPENSE") {
    const n = parsed.installments || 1;
    const perInstallment = Math.round((parsed.amount / n) * 100) / 100;
    const createdIds: string[] = [];
    for (let i=0;i<n;i++) {
      const d = new Date(parsed.date);
      d.setMonth(d.getMonth()+i);
      const tx = await prisma.transaction.create({
        data: {
          householdId: hh.id, accountId,
          categoryId: parsed.categoryId || null,
          createdById: user.id, paidById: user.id,
          type: "EXPENSE", scope: "PERSONAL", amount: perInstallment,
          description: `${parsed.description} (${i+1}/${n})`,
          date: d, splitMode: "EQUAL",
          notes: `Parcelado ${n}x • total ${brl(parsed.amount)}`,
        },
      });
      createdIds.push(tx.id);
    }
    revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/budgets");
    return NextResponse.json({ ok:true, mode:"created", message:`Lançado parcelado: ${parsed.description} • ${n}x de ${brl(perInstallment)} (total ${brl(parsed.amount)})${catName?` • ${catName}`:""}${accName?` • ${accName}`:""}`, count: createdIds.length });
  }

  const tx = await prisma.transaction.create({
    data: {
      householdId: hh.id, accountId,
      categoryId: parsed.type === "TRANSFER" ? null : (parsed.categoryId || null),
      createdById: user.id, paidById: user.id,
      type: parsed.type, scope: "PERSONAL", amount: parsed.amount, description: parsed.description, date: parsed.date, splitMode: "EQUAL",
    },
  });
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/budgets");
  return NextResponse.json({ ok:true, mode:"created", message:`Lançado: ${parsed.description} • ${brl(parsed.amount)}${catName?` • ${catName}`:""}${accName?` • ${accName}`:""}`, txId: tx.id });
}
