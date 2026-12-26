import { summarizeCards, daysUntil } from "./cards";

export type ForecastEvent = {
  date: Date;
  label: string;
  amount: number; // sinalizado: + receita, - despesa
  kind: "recurring" | "installment" | "card" | "investment" | "income";
  accountId?: string;
  detail?: string;
};

export type Forecast = {
  events: ForecastEvent[];
  startBalance: number;
  endBalance: number;
  minBalance: number;
  minDate: Date | null;
  totalIn: number;
  totalOut: number;
  horizonDays: number;
};

export function buildForecast(args: {
  accounts: { id: string; name: string; type: string; initialBalance: number; closingDay?: number | null; dueDay?: number | null; icon?: string | null; color?: string | null }[];
  allTx: { id: string; accountId: string; transferToId?: string | null; type: string; amount: number; date: Date; description: string; recurringRuleId?: string | null; installmentGroupId?: string | null; installmentIndex?: number | null; installmentCount?: number | null }[];
  recurring: { id: string; description: string; amount: number; dayOfMonth: number; type: string; active: boolean; frequency?: string | null; monthOfYear?: number | null; accountId: string }[];
  autoPlans: { id: string; amount: number; dayOfMonth: number; active: boolean; asset: { ticker: string } }[];
  skippedRuleMonths?: { recurringRuleId: string; month: string }[];
  horizonDays?: number;
  ref?: Date;
}): Forecast {
  const horizonDays = args.horizonDays ?? 30;
  const ref = args.ref ?? new Date();
  const today = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const limit = new Date(today); limit.setDate(limit.getDate() + horizonDays);
  const events: ForecastEvent[] = [];

  const cashAccounts = args.accounts.filter(a => a.type !== "CREDIT_CARD");
  const cashIds = new Set(cashAccounts.map(a => a.id));
  let startBalance = 0;
  for (const a of cashAccounts) {
    let bal = a.initialBalance;
    for (const t of args.allTx) {
      if (t.accountId === a.id) { if (t.type === "INCOME") bal += t.amount; if (t.type === "EXPENSE" || t.type === "TRANSFER") bal -= t.amount; }
      if (t.transferToId === a.id && t.type === "TRANSFER") bal += t.amount;
    }
    startBalance += bal;
  }

  // 1. recorrências (mensais e anuais), sem duplicar as já lançadas nem as puladas no mês
  const skipSet = new Set((args.skippedRuleMonths || []).map(s => `${s.recurringRuleId}|${s.month}`));
  const monthsAhead = Math.ceil(horizonDays / 28) + 1;
  for (const r of args.recurring) {
    if (!r.active) continue;
    for (let i = 0; i <= monthsAhead; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, Math.min(r.dayOfMonth, 28), 12);
      if (d < today || d > limit) continue;
      if ((r.frequency || "MONTHLY") === "YEARLY" && r.monthOfYear && d.getMonth() + 1 !== r.monthOfYear) continue;
      const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (skipSet.has(`${r.id}|${mk}`)) continue;
      const already = args.allTx.some(t => t.recurringRuleId === r.id && new Date(t.date).toDateString() === d.toDateString());
      if (already) continue;
      events.push({ date: d, label: r.description, amount: r.type === "INCOME" ? r.amount : -r.amount, kind: r.type === "INCOME" ? "income" : "recurring", accountId: r.accountId, detail: (r.frequency || "MONTHLY") === "YEARLY" ? "anual" : "fixo mensal" });
    }
  }

  // 2. parcelas futuras (lançamentos já criados ou próximos meses)
  const groups = new Map<string, typeof args.allTx>();
  for (const t of args.allTx) {
    if (!t.installmentGroupId || !t.installmentCount || !t.installmentIndex) continue;
    const arr = groups.get(t.installmentGroupId) || [];
    arr.push(t); groups.set(t.installmentGroupId, arr);
  }
  for (const [, txs] of groups) {
    txs.sort((a, b) => (a.installmentIndex || 0) - (b.installmentIndex || 0));
    const first = txs[0];
    const startIdx = first.installmentIndex || 1;
    const totalCount = first.installmentCount || 1;
    if (startIdx >= totalCount) continue;
    const base = new Date(first.date);
    const existingIndexes = new Set(txs.map(t => t.installmentIndex));
    for (let idx = startIdx + 1; idx <= totalCount; idx++) {
      if (existingIndexes.has(idx)) continue;
      const step = idx - startIdx;
      const d = new Date(base.getFullYear(), base.getMonth() + step, base.getDate(), 12);
      if (d > limit) break;
      if (d < today) continue;
      events.push({ date: d, label: `${first.description.replace(/\s*\(\d+\/\d+\)\s*$/, "")} (${idx}/${totalCount})`, amount: -first.amount, kind: "installment", accountId: first.accountId, detail: "parcela futura" });
    }
  }

  // 3. faturas de cartão com vencimento no horizonte
  const cards = summarizeCards(args.accounts, args.allTx, ref);
  for (const c of cards) {
    if (!c.closed || c.toPay <= 0) continue;
    if (c.closed.due < today || c.closed.due > limit) continue;
    events.push({ date: c.closed.due, label: `Fatura ${c.account.name}`, amount: -c.toPay, kind: "card", accountId: c.account.id, detail: "vencimento da fatura fechada" });
  }

  // 4. aportes recorrentes de investimentos
  for (const p of args.autoPlans) {
    if (!p.active) continue;
    for (let i = 0; i <= monthsAhead; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, Math.min(p.dayOfMonth, 28), 12);
      if (d < today || d > limit) continue;
      const already = args.allTx.some(t => t.description.toLowerCase().includes(`aporte ${p.asset.ticker.toLowerCase()}`) && new Date(t.date).toDateString() === d.toDateString());
      if (already) continue;
      events.push({ date: d, label: `Aporte ${p.asset.ticker}`, amount: -p.amount, kind: "investment", detail: "aporte automático" });
    }
  }

  events.sort((a, b) => a.date.getTime() - b.date.getTime() || b.amount - a.amount);
  let running = startBalance;
  let minBalance = startBalance;
  let minDate: Date | null = null;
  for (const e of events) {
    if (e.kind === "card" && !cashIds.size) continue;
    running += e.amount;
    if (running < minBalance) { minBalance = running; minDate = e.date; }
  }
  return {
    events,
    startBalance,
    endBalance: running,
    minBalance,
    minDate,
    totalIn: events.filter(e => e.amount > 0).reduce((s, e) => s + e.amount, 0),
    totalOut: events.filter(e => e.amount < 0).reduce((s, e) => s - e.amount, 0),
    horizonDays,
  };
}

export function forecastHeadline(f: Forecast) {
  const d = f.minDate ? ` (${daysUntil(f.minDate)} dias)` : "";
  return `Sobra prevista em ${f.horizonDays} dias: R$ ${f.endBalance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}. Menor saldo previsto: R$ ${f.minBalance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}${d}.`;
}

export function calcEmergencyReserve(args: {
  liquidBalance: number;
  allTx: { type: string; amount: number; date: Date }[];
  ref?: Date;
}) {
  const ref = args.ref ?? new Date();
  const windowStart = new Date(ref.getFullYear(), ref.getMonth() - 2, 1, 0, 0, 0);
  const windowEnd = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59);
  const byMonth = new Map<string, number>();
  for (const t of args.allTx) {
    if (t.type !== "EXPENSE") continue;
    const d = new Date(t.date);
    if (d < windowStart || d > windowEnd) continue;
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    byMonth.set(mk, (byMonth.get(mk) || 0) + t.amount);
  }
  const monthCount = Math.max(1, Math.min(3, byMonth.size));
  const totalExpense = Array.from(byMonth.values()).reduce((s, v) => s + v, 0);
  const avgMonthlyExpense = totalExpense / monthCount;
  const reserveMonths = avgMonthlyExpense > 0 ? Math.max(0, args.liquidBalance / avgMonthlyExpense) : 0;
  const target6Months = avgMonthlyExpense * 6;
  const gapTo6Months = Math.max(0, target6Months - Math.max(0, args.liquidBalance));
  return { avgMonthlyExpense, reserveMonths, target6Months, gapTo6Months };
}

export function buildMonthlyProjectionSummary(forecast: Forecast): {
  month: string;
  inflow: number;
  outflow: number;
  net: number;
  endBalance: number;
}[] {
  const map = new Map<string, { inflow: number; outflow: number }>();
  for (const e of forecast.events) {
    const d = new Date(e.date);
    const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const entry = map.get(month) || { inflow: 0, outflow: 0 };
    if (e.amount >= 0) entry.inflow += e.amount;
    else entry.outflow += -e.amount;
    map.set(month, entry);
  }
  let running = forecast.startBalance;
  const months = Array.from(map.keys()).sort();
  return months.map(month => {
    const entry = map.get(month)!;
    const net = entry.inflow - entry.outflow;
    running += net;
    return { month, inflow: entry.inflow, outflow: entry.outflow, net, endBalance: running };
  });
}
