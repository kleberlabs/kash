import { brl } from "./format";

export type CardAccount = { id: string; name: string; type: string; icon?: string | null; color?: string | null; closingDay?: number | null; dueDay?: number | null; creditLimit?: number | null; initialBalance: number };
export type CardTx = { id: string; accountId: string; transferToId?: string | null; type: string; amount: number; date: Date; description: string };

export type Cycle = {
  start: Date;
  end: Date;
  close: Date;
  due: Date;
  spent: number;
  paid: number;
  transactions: CardTx[];
};

function makeDate(y: number, m: number, day: number) {
  return new Date(y, m, Math.min(day, 28), 23, 59, 59);
}

function dueForClose(close: Date, dueDay: number) {
  const d = Math.min(Math.max(1, dueDay), 28);
  let due = makeDate(close.getFullYear(), close.getMonth(), d);
  if (due <= close) due = makeDate(close.getFullYear(), close.getMonth() + 1, d);
  return due;
}

/** Calcula o ciclo aberto (fecha no próximo closingDay) e o ciclo fechado (vence no próximo dueDay). */
export function cardCycles(account: CardAccount, allTx: CardTx[], ref = new Date()): {
  open: Cycle | null;
  closed: Cycle | null;
  balance: number;
  toPay: number;
  limit: number | null;
  usedLimit: number;
  availableLimit: number | null;
  limitPct: number | null;
} {
  let balance = account.initialBalance;
  for (const t of allTx) {
    if (t.accountId === account.id) {
      if (t.type === "INCOME") balance += t.amount;
      if (t.type === "EXPENSE" || t.type === "TRANSFER") balance -= t.amount;
    }
    if (t.transferToId === account.id && t.type === "TRANSFER") balance += t.amount;
  }
  const closing = account.closingDay || 10;
  const dueDay = account.dueDay || Math.min(28, closing + 10);
  const r = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 12);
  const thisClose = makeDate(r.getFullYear(), r.getMonth(), closing);

  const build = (start: Date, end: Date, close: Date): Cycle => {
    const due = dueForClose(close, dueDay);
    const transactions = allTx.filter(t => t.date > start && t.date <= end && (t.accountId === account.id || (t.transferToId === account.id && t.type === "TRANSFER")));
    const spent = transactions.filter(t => t.accountId === account.id && t.type === "EXPENSE").reduce((s, t) => s + t.amount, 0);
    const paid = transactions.filter(t => t.transferToId === account.id && t.type === "TRANSFER").reduce((s, t) => s + t.amount, 0);
    return { start, end, close, due, spent, paid, transactions };
  };

  // ciclo aberto: começa no fechamento anterior, termina no próximo fechamento
  let openClose = thisClose;
  let openStart = makeDate(r.getFullYear(), r.getMonth() - 1, closing);
  if (r > thisClose) {
    openClose = makeDate(r.getFullYear(), r.getMonth() + 1, closing);
    openStart = thisClose;
  }
  const open = build(openStart, openClose, openClose);
  const closed = build(makeDate(openStart.getFullYear(), openStart.getMonth() - 1, closing), openStart, openStart);
  const toPay = Math.max(0, -balance);
  const limit = account.creditLimit && account.creditLimit > 0 ? account.creditLimit : null;
  const usedLimit = toPay;
  const availableLimit = limit != null ? Math.max(0, limit - toPay) : null;
  const limitPct = limit != null ? Math.min(999, (toPay / limit) * 100) : null;
  return { open, closed, balance, toPay, limit, usedLimit, availableLimit, limitPct };
}

export function daysUntil(date: Date, ref = new Date()) {
  const a = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const b = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function dueLabel(date: Date, ref = new Date()) {
  const d = daysUntil(date, ref);
  if (d < 0) return `venceu há ${-d} dia(s)`;
  if (d === 0) return "vence hoje";
  if (d === 1) return "vence amanhã";
  return `vence em ${d} dias`;
}

export function summarizeCards(cards: CardAccount[], allTx: CardTx[], ref = new Date()) {
  return cards.filter(c => c.type === "CREDIT_CARD").map(c => ({ account: c, ...cardCycles(c, allTx, ref) }));
}

export function cardMessage(c: ReturnType<typeof summarizeCards>[number]) {
  return `${c.account.name}: fatura atual ${brl(c.open?.spent || 0)}, fechada ${brl(c.closed?.spent || 0)} (${c.closed ? dueLabel(c.closed.due) : "sem ciclo"}), total a pagar ${brl(c.toPay)}.`;
}
