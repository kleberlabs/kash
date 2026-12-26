type SplitInput = { mode: string; amount: number; paidById?: string | null; memberIds: string[]; percents?: Record<string, number> };

export function calcSplits(input: SplitInput) {
  const { mode, amount, memberIds } = input;
  const abs = Math.abs(amount);
  if (mode === "FULL_PAYER" && input.paidById) {
    return memberIds.map(id => ({ userId: id, amount: id === input.paidById ? abs : 0 }));
  }
  if (mode === "FULL_OTHER" && input.paidById) {
    const other = memberIds.find(id => id !== input.paidById);
    return memberIds.map(id => ({ userId: id, amount: id === other ? abs : 0 }));
  }
  if (mode === "PERCENT" && input.percents) {
    return memberIds.map(id => ({ userId: id, amount: +(abs * ((input.percents?.[id] ?? 0) / 100)).toFixed(2), percent: input.percents?.[id] ?? 0 }));
  }
  // EQUAL default
  const base = +(abs / Math.max(memberIds.length, 1)).toFixed(2);
  const splits = memberIds.map(id => ({ userId: id, amount: base }));
  const diff = +(abs - base * splits.length).toFixed(2);
  if (splits[0]) splits[0].amount = +(splits[0].amount + diff).toFixed(2);
  return splits;
}

export type SettlementTx = {
  amount: number; paidById: string | null; scope: string; type: string;
  splits: { userId: string; amount: number }[];
};

export function calcSettlement(transactions: SettlementTx[], memberIds: string[]) {
  const paid: Record<string, number> = {};
  const owes: Record<string, number> = {};
  for (const id of memberIds) { paid[id] = 0; owes[id] = 0; }
  for (const t of transactions) {
    if (t.type !== "EXPENSE" || t.scope !== "SHARED" || !t.paidById) continue;
    paid[t.paidById] = (paid[t.paidById] ?? 0) + t.amount;
    for (const s of t.splits) {
      owes[s.userId] = (owes[s.userId] ?? 0) + s.amount;
    }
  }
  const balances = memberIds.map(id => ({ userId: id, paid: +(paid[id] ?? 0).toFixed(2), owes: +(owes[id] ?? 0).toFixed(2), net: +((paid[id] ?? 0) - (owes[id] ?? 0)).toFixed(2) }));
  // compute minimal transfers for any number of members (2 or more)
  const debtors = balances.filter(b => b.net < -0.01).map(b => ({ userId: b.userId, amount: +(-b.net).toFixed(2) })).sort((x, y) => y.amount - x.amount);
  const creditors = balances.filter(b => b.net > 0.01).map(b => ({ userId: b.userId, amount: +b.net.toFixed(2) })).sort((x, y) => y.amount - x.amount);
  const transfers: { from: string; to: string; amount: number }[] = [];
  let di = 0, ci = 0;
  while (di < debtors.length && ci < creditors.length) {
    const amt = +Math.min(debtors[di].amount, creditors[ci].amount).toFixed(2);
    if (amt > 0.01) transfers.push({ from: debtors[di].userId, to: creditors[ci].userId, amount: amt });
    debtors[di].amount = +(debtors[di].amount - amt).toFixed(2);
    creditors[ci].amount = +(creditors[ci].amount - amt).toFixed(2);
    if (debtors[di].amount <= 0.01) di++;
    if (creditors[ci].amount <= 0.01) ci++;
  }
  // for 2 people, net>0 means others owe them
  let message = "Tudo equilibrado neste mês.";
  if (memberIds.length === 2) {
    const [a, b] = balances;
    if (a.net > 0.01) message = `${a.userId} recebe ${a.net.toFixed(2)} de ${b.userId}`;
    else if (b.net > 0.01) message = `${b.userId} recebe ${b.net.toFixed(2)} de ${a.userId}`;
  } else if (transfers.length > 0) {
    message = transfers.map(tr => `${tr.to} recebe ${tr.amount.toFixed(2)} de ${tr.from}`).join(" • ");
  }
  return { balances, transfers, message };
}
