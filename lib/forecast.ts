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

  // 1. recorrências (mensais e anuais), sem duplicar as já lançadas
  for (const r of args.recurring) {
    if (!r.active) continue;
    for (let i = 0; i <= 2; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() + i, Math.min(r.dayOfMonth, 28), 12);
      if (d < today || d > limit) continue;
      if ((r.frequency || "MONTHLY") === "YEARLY" && r.monthOfYear && d.getMonth() + 1 !== r.monthOfYear) continue;
      const already = args.allTx.some(t => t.recurringRuleId === r.id && new Date(t.date).toDateString() === d.toDateString());
      if (already) continue;
      events.push({ date: d, label: r.description, amount: r.type === "INCOME" ? r.amount : -r.amount, kind: r.type === "INCOME" ? "income" : "recurring", accountId: r.accountId, detail: (r.frequency || "MONTHLY") === "YEARLY" ? "anual" : "fixo mensal" });
    }
  }

  // 2. parcelas futuras (lançamentos já criados ou próximos meses)
  const groups = new Map<string, typeof args.allTx>();
  for (const t of args.allTx) {
    if (!t.installmentGroupId || !t.installmentCount || !t.installmentIndex) continue;
    if (t.installmentIndex >= t.installmentCount) continue;
    const arr = groups.get(t.installmentGroupId) || [];
    arr.push(t); groups.set(t.installmentGroupId, arr);
  }
  for (const [gid, txs] of groups) {
    const first = txs[0];
    const base = new Date(first.date);
    for (let i = 1; i <= 48; i++) {
      const d = new Date(base.getFullYear(), base.getMonth() + i, base.getDate(), 12);
      if (d > limit) break;
      if (d < today) continue;
      const exists = txs.some(t => new Date(t.date).toDateString() === d.toDateString());
      if (exists) continue;
      events.push({ date: d, label: `${first.description.replace(/\s*\(\d+\/\d+\)\s*$/, "")} (${i + 1}/${first.installmentCount})`, amount: -first.amount, kind: "installment", accountId: first.accountId, detail: "parcela futura" });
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
    for (let i = 0; i <= 2; i++) {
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
