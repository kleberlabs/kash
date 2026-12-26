import { brl } from "./format";

export type Insight = { tone: "warn" | "bad" | "info" | "good"; title: string; detail: string };

type Tx = { id:string; amount:number; type:string; date:Date; description:string; categoryId?:string|null; category?:{name:string}|null; accountId:string };
type BudgetRow = { name:string; limit:number; spent:number; pct:number };
type Recurring = { id:string; description:string; amount:number; dayOfMonth:number; type:string; active:boolean };
type CategorySpend = { name:string; value:number };
type CardAlert = { name: string; toPay: number; closedDue?: Date | null };
type DebtAlert = { name: string; remainingAmount: number; monthlyPayment: number; nextDueDate?: Date | null; status: string };
type DividendAlert = { ticker: string; payDate: Date; estimatedTotal: number; status: string };

export function buildInsights(args: {
  month: string;
  income: number; expense: number; net: number;
  budgetRows: BudgetRow[];
  upcoming: (Recurring & { isPast:boolean })[];
  transactions: Tx[];
  byCategory: CategorySpend[];
  prevByCategory: Record<string, number>; // category name -> previous month spend
  totalBalance: number;
  cards?: CardAlert[];
  debts?: DebtAlert[];
  scheduledDividends?: DividendAlert[];
  ref?: Date;
}): Insight[] {
  const out: Insight[] = [];
  const ref = args.ref ?? new Date();
  const startOfToday = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const dayDiff = (d: Date) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.round((x.getTime() - startOfToday.getTime()) / 86400000);
  };

  // budget over
  for (const b of args.budgetRows) {
    if (b.pct >= 100) out.push({ tone: "bad", title: `Orçamento estourado: ${b.name}`, detail: `${brl(b.spent)} de ${brl(b.limit)} (${Math.round(b.pct)}%).` });
    else if (b.pct >= 80) out.push({ tone: "warn", title: `Perto do limite: ${b.name}`, detail: `${brl(b.spent)} de ${brl(b.limit)} (${Math.round(b.pct)}%).` });
  }

  // month negative
  if (args.expense > 0 && args.net < 0) {
    out.push({ tone: "bad", title: "Mês no vermelho", detail: `Despesas (${brl(args.expense)}) superaram receitas (${brl(args.income)}) em ${brl(Math.abs(args.net))}.` });
  } else if (args.income > 0 && args.net > 0) {
    // small positive note only when nothing bad
  }

  // upcoming recurring (next 7 days incl today)
  const today = ref.getDate();
  const soon = args.upcoming.filter(r => r.active && r.type === "EXPENSE" && !r.isPast && r.dayOfMonth - today <= 7);
  for (const r of soon.slice(0,3)) {
    const inDays = r.dayOfMonth - today;
    out.push({ tone: "info", title: `Conta fixa chegando: ${r.description}`, detail: `${brl(r.amount)} no dia ${r.dayOfMonth}${inDays===0?" (hoje)":inDays===1?" (amanhã)":` (em ${inDays} dias)`}.` });
  }

  // credit card invoices due soon or overdue
  for (const c of args.cards || []) {
    if (c.toPay <= 0 || !c.closedDue) continue;
    const diff = dayDiff(new Date(c.closedDue));
    if (diff < 0) {
      out.push({ tone: "bad", title: `Fatura vencida: ${c.name}`, detail: `${brl(c.toPay)} venceu há ${-diff} dia(s).` });
    } else if (diff <= 7) {
      out.push({ tone: "warn", title: `Fatura vencendo: ${c.name}`, detail: `${brl(c.toPay)} ${diff === 0 ? "vence hoje" : diff === 1 ? "vence amanhã" : `vence em ${diff} dias`}.` });
    }
  }

  // debts overdue or due soon
  for (const d of args.debts || []) {
    if (d.status === "PAID" || d.remainingAmount <= 0.01 || !d.nextDueDate) continue;
    const diff = dayDiff(new Date(d.nextDueDate));
    const val = d.monthlyPayment > 0 ? d.monthlyPayment : d.remainingAmount;
    if (diff < 0) {
      out.push({ tone: "bad", title: `Dívida em atraso: ${d.name}`, detail: `Parcela ${brl(val)} vencida há ${-diff} dia(s).` });
    } else if (diff <= 7) {
      out.push({ tone: "warn", title: `Dívida vencendo: ${d.name}`, detail: `Parcela ${brl(val)} ${diff === 0 ? "vence hoje" : diff === 1 ? "vence amanhã" : `vence em ${diff} dias`}.` });
    }
  }

  // scheduled dividends arriving today or within 7 days
  for (const div of args.scheduledDividends || []) {
    if (div.status !== "SCHEDULED" || div.estimatedTotal <= 0) continue;
    const diff = dayDiff(new Date(div.payDate));
    if (diff >= 0 && diff <= 7) {
      out.push({
        tone: "good",
        title: diff === 0 ? `Provento hoje: ${div.ticker}` : `Provento chegando: ${div.ticker}`,
        detail: `Estimativa de ${brl(div.estimatedTotal)} ${diff === 0 ? "previsto para hoje" : diff === 1 ? "previsto para amanhã" : `em ${diff} dias`}.`,
      });
    }
  }

  // possible duplicates (same day, same amount, same type, similar desc/account)
  const seen = new Map<string, Tx[]>();
  for (const t of args.transactions) {
    if (t.type === "TRANSFER") continue;
    const day = new Date(t.date).toISOString().slice(0,10);
    const key = `${t.type}|${day}|${t.amount.toFixed(2)}|${t.accountId}`;
    const arr = seen.get(key) || []; arr.push(t); seen.set(key, arr);
  }
  let dupCount = 0;
  for (const [, arr] of seen) {
    if (arr.length >= 2) {
      dupCount += arr.length - 1;
      const t = arr[0];
      out.push({ tone: "warn", title: "Possível lançamento duplicado", detail: `${arr.length}x "${t.description}" (${brl(t.amount)}) em ${new Date(t.date).toLocaleDateString("pt-BR")}.` });
    }
    if (dupCount >= 2) break;
  }

  // category above average (prev month)
  for (const c of args.byCategory) {
    const prev = args.prevByCategory[c.name];
    if (prev && prev > 0 && c.value > prev * 1.35 && c.value - prev > 50) {
      out.push({ tone: "warn", title: `Gasto acima do normal: ${c.name}`, detail: `${brl(c.value)} neste mês vs ${brl(prev)} no mês anterior (+${Math.round(((c.value-prev)/prev)*100)}%).` });
    }
  }

  // low balance
  if (args.totalBalance < 0) out.push({ tone: "bad", title: "Saldo total negativo", detail: `Suas contas somadas estão em ${brl(args.totalBalance)}.` });

  // good state
  if (out.length === 0) {
    out.push({ tone: "good", title: "Tudo sob controle", detail: "Nenhum alerta importante neste mês. Continue registrando seus lançamentos." });
  }

  // priority sort
  const rank = { bad: 0, warn: 1, info: 2, good: 3 } as const;
  out.sort((a,b)=>rank[a.tone]-rank[b.tone]);
  return out.slice(0, 6);
}
