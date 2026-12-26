#!/usr/bin/env node
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "child_process";

const prisma = new PrismaClient();

function brl(n) {
  return Number(n || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

async function main() {
  const hh = await prisma.household.findFirst();
  if (!hh) return;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const in3Days = new Date(startOfToday);
  in3Days.setDate(in3Days.getDate() + 3);
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const [rules, skips, monthTx, debts, divs] = await Promise.all([
    prisma.recurringRule.findMany({ where: { householdId: hh.id, active: true, type: "EXPENSE" } }),
    prisma.recurringSkip.findMany({ where: { householdId: hh.id, month } }),
    prisma.transaction.findMany({ where: { householdId: hh.id, recurringRuleId: { not: null }, date: { gte: monthStart, lte: monthEnd } }, select: { recurringRuleId: true } }),
    prisma.debt.findMany({ where: { householdId: hh.id, status: "ACTIVE" } }),
    prisma.scheduledDividend.findMany({ where: { householdId: hh.id, status: "SCHEDULED", payDate: { gte: startOfToday, lte: in3Days } } }),
  ]);

  const skipIds = new Set(skips.map(s => s.recurringRuleId));
  const doneIds = new Set(monthTx.map(t => t.recurringRuleId));
  const todayDay = now.getDate();
  const lines = [];

  for (const r of rules) {
    if (skipIds.has(r.id) || doneIds.has(r.id)) continue;
    if (r.frequency === "YEARLY" && r.monthOfYear && r.monthOfYear !== now.getMonth() + 1) continue;
    const diff = r.dayOfMonth - todayDay;
    if (diff >= 0 && diff <= 3) {
      lines.push(`• Conta: ${r.description} (${brl(r.amount)}) ${diff === 0 ? "vence hoje" : `em ${diff}d`}`);
    }
  }

  for (const d of debts) {
    if (!d.nextDueDate || d.remainingAmount <= 0.01) continue;
    const due = new Date(d.nextDueDate);
    const diff = Math.round((new Date(due.getFullYear(), due.getMonth(), due.getDate()) - startOfToday) / 86400000);
    if (diff <= 3) {
      const val = d.monthlyPayment > 0 ? d.monthlyPayment : d.remainingAmount;
      lines.push(`• Dívida: ${d.name} (${brl(val)}) ${diff < 0 ? `atrasada há ${-diff}d` : diff === 0 ? "vence hoje" : `em ${diff}d`}`);
    }
  }

  for (const p of divs) {
    const dt = new Date(p.payDate);
    const diff = Math.round((new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()) - startOfToday) / 86400000);
    lines.push(`• Provento: ${p.ticker} (+${brl(p.estimatedTotal)}) ${diff === 0 ? "cai hoje" : `em ${diff}d`}`);
  }

  if (lines.length === 0) return;

  const body = lines.slice(0, 8).join("\n");
  try {
    execFileSync("notify-send", ["-a", "Kash", "-i", "applications-finance", "Kash — Alertas financeiros", body]);
  } catch {
    console.log("Kash — Alertas financeiros\n" + body);
  }
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
