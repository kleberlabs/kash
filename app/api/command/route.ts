import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseQuickPhrase } from "@/lib/quickAdd";
import { parseQuickAccountPhrase } from "@/lib/quickAccount";
import { isQuestion, answerQuestion } from "@/lib/command";
import { findRuleMatch } from "@/lib/categorize";
import { summarizeCards, dueLabel } from "@/lib/cards";
import { buildForecast } from "@/lib/forecast";
import { monthKey, brl } from "@/lib/format";
import { randomUUID } from "crypto";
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

  const [categories, accounts, allTx, budgets, recurring, rules, assets, autoPlans, goals] = await Promise.all([
    prisma.category.findMany({ where: { householdId: hh.id }, select: { id: true, name: true, type: true } }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true }, select: { id: true, name: true, type: true, initialBalance: true, closingDay: true, dueDay: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id }, include: { category: true, account: true } }),
    prisma.budget.findMany({ where: { householdId: hh.id, month }, include: { category: true } }),
    prisma.recurringRule.findMany({ where: { householdId: hh.id, active: true } }),
    prisma.categoryRule.findMany({ where: { householdId: hh.id } }),
    prisma.investmentAsset.findMany({ where: { householdId: hh.id } }),
    prisma.investmentAutoPlan.findMany({ where: { householdId: hh.id, active: true }, include: { asset: true } }),
    prisma.goal.findMany({ where: { householdId: hh.id } }),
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
  const cards = summarizeCards(accounts, allTx);
  const forecast = buildForecast({ accounts, allTx: allTx as any, recurring: recurring as any, autoPlans: autoPlans as any });
  const currentInvested = assets.reduce((s,a)=>s+a.quantity*a.currentPrice,0);
  const costInvested = assets.reduce((s,a)=>s+a.quantity*a.avgPrice,0);
  const totalBalance = balances.reduce((s,a)=>s+a.balance,0);
  const avgExpense = expense > 0 ? expense : 3000;
  const reserveGoal = goals.find(g => /reserva/i.test(g.name));
  const savingsBalance = balances.filter(a => a.type === "SAVINGS").reduce((s,a) => s + a.balance, 0);
  const reserveMonths = reserveGoal ? reserveGoal.currentAmount / avgExpense : (savingsBalance > 0 ? savingsBalance / avgExpense : undefined);

  const ctx = {
    month, income, expense, net: income-expense, accounts: balances, transactions: monthTx as any, byCategory,
    recurring: recurring as any, budgetRows, totalBalance,
    cards: cards.map(c => ({ name: c.account.name, toPay: c.toPay, openSpent: c.open?.spent || 0, closedSpent: c.closed?.spent || 0, dueText: c.closed ? dueLabel(c.closed.due) : "sem ciclo" })),
    forecast,
    investments: { current: currentInvested, invested: costInvested, result: currentInvested - costInvested, wealth: totalBalance + currentInvested },
    reserveMonths,
  };

  if (isQuestion(phrase)) {
    return NextResponse.json({ ok:true, mode:"answer", answer: answerQuestion(phrase, ctx) });
  }

  // criar conta ou cartao por comando: "cartão crédito santander limite 20k vence dia 05", "conta caixa cc"
  const quickAcc = parseQuickAccountPhrase(phrase);
  if (quickAcc) {
    const created = await prisma.account.create({
      data: {
        householdId: hh.id,
        name: quickAcc.name,
        type: quickAcc.type,
        icon: quickAcc.icon,
        color: quickAcc.color,
        initialBalance: quickAcc.initialBalance,
        creditLimit: quickAcc.creditLimit,
        closingDay: quickAcc.closingDay,
        dueDay: quickAcc.dueDay,
      },
    });
    revalidatePath("/accounts"); revalidatePath("/cards"); revalidatePath("/dashboard"); revalidatePath("/transactions"); revalidatePath("/projection");
    const details: string[] = [];
    if (quickAcc.creditLimit) details.push(`Limite ${brl(quickAcc.creditLimit)}`);
    if (quickAcc.initialBalance) details.push(`Saldo inicial ${brl(quickAcc.initialBalance)}`);
    if (quickAcc.closingDay) details.push(`Fecha dia ${quickAcc.closingDay}`);
    if (quickAcc.dueDay) details.push(`Vence dia ${quickAcc.dueDay}`);
    const kindLabel = quickAcc.type === "CREDIT_CARD" ? "Cartão criado" : "Conta criada";
    return NextResponse.json({
      ok: true,
      mode: "created",
      accountId: created.id,
      message: `${kindLabel}: ${created.name}${details.length ? ` • ${details.join(" • ")}` : ""}`,
    });
  }

  const parsed = parseQuickPhrase(phrase, { categories, accounts });
  if (!parsed) {
    return NextResponse.json({ ok:true, mode:"answer", answer: answerQuestion(phrase, ctx) });
  }
  let accountId = parsed.accountId || accounts.find(a=>a.type==="CHECKING")?.id || accounts[0]?.id;
  if (!accountId) return NextResponse.json({ ok:false, error:"Nenhuma conta cadastrada." });

  // pagamento de fatura: "paguei fatura 1200 nubank"
  const isFaturaPay = /fatura/i.test(parsed.description) || /paguei fatura/i.test(phrase);
  let transferToId: string | null = null;
  if (isFaturaPay) {
    const card = accounts.find(a => a.type === "CREDIT_CARD" && (parsed.description.toLowerCase().includes(a.name.split(" ")[0].toLowerCase()) || !parsed.accountId));
    const source = accounts.find(a => a.id !== card?.id && a.type !== "CREDIT_CARD");
    if (card && source) { accountId = source.id; transferToId = card.id; }
  }

  // categoria aprendida (Sherlock local)
  const categoryId = parsed.categoryId || findRuleMatch(parsed.description, rules, parsed.type)?.categoryId || null;
  const catName = categories.find(c=>c.id===categoryId)?.name;
  const accName = accounts.find(a=>a.id===accountId)?.name;

  // compra parcelada
  if ((parsed.installments || 1) > 1 && parsed.type === "EXPENSE" && !isFaturaPay) {
    const n = parsed.installments || 1;
    const perInstallment = Math.round((parsed.amount / n) * 100) / 100;
    const groupId = randomUUID();
    for (let i=0;i<n;i++) {
      const d = new Date(parsed.date);
      d.setMonth(d.getMonth()+i);
      await prisma.transaction.create({
        data: {
          householdId: hh.id, accountId,
          categoryId,
          createdById: user.id, paidById: user.id,
          type: "EXPENSE", scope: "PERSONAL", amount: perInstallment,
          description: `${parsed.description} (${i+1}/${n})`,
          date: d, splitMode: "EQUAL",
          installmentGroupId: groupId, installmentIndex: i + 1, installmentCount: n,
          notes: `Parcelado ${n}x • total ${brl(parsed.amount)}`,
        },
      });
    }
    revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/budgets"); revalidatePath("/installments"); revalidatePath("/projection");
    return NextResponse.json({ ok:true, mode:"created", message:`Lançado parcelado: ${parsed.description} • ${n}x de ${brl(perInstallment)} (total ${brl(parsed.amount)})${catName?` • ${catName}`:""}${accName?` • ${accName}`:""}`, count: n });
  }

  const tx = await prisma.transaction.create({
    data: {
      householdId: hh.id, accountId, transferToId: isFaturaPay ? transferToId : null,
      categoryId: parsed.type === "TRANSFER" || isFaturaPay ? null : categoryId,
      createdById: user.id, paidById: user.id,
      type: isFaturaPay ? "TRANSFER" : parsed.type, scope: "PERSONAL", amount: parsed.amount, description: parsed.description, date: parsed.date, splitMode: "EQUAL",
    },
  });
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/budgets"); revalidatePath("/cards"); revalidatePath("/projection");
  return NextResponse.json({ ok:true, mode:"created", message:`Lançado: ${parsed.description} • ${brl(parsed.amount)}${isFaturaPay ? ` • fatura paga` : ""}${catName?` • ${catName}`:""}${accName?` • ${accName}`:""}`, txId: tx.id });
}
