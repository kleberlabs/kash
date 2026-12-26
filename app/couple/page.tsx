import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey, monthLabel } from "@/lib/format";
import { calcSettlement } from "@/lib/couple";

export default async function CouplePage({ searchParams }: { searchParams: { month?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const month = searchParams.month || monthKey(new Date());
  const [y,m] = month.split("-").map(Number);
  const start = new Date(y,m-1,1); const end = new Date(y,m,0,23,59,59);
  const [members, txs] = await Promise.all([
    prisma.householdMember.findMany({ where: { householdId: hh.id }, include: { user: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id, type: "EXPENSE", scope: "SHARED", date: { gte: start, lte: end } }, include: { paidBy: true, category: true, splits: true }, orderBy: { date: "desc" } }),
  ]);
  const memberIds = members.map(m=>m.userId);
  const nameById = Object.fromEntries(members.map(m=>[m.userId,m.user.name]));
  const settlement = calcSettlement(txs.map(t => ({ amount:t.amount, paidById:t.paidById, scope:t.scope, type:t.type, splits:t.splits })), memberIds);
  const a = settlement.balances[0]; const b = settlement.balances[1];
  let headline = "Tudo equilibrado neste mês.";
  if (a && b) {
    if (a.net > 0.01) headline = `${nameById[b.userId]} deve ${brl(a.net)} para ${nameById[a.userId]}`;
    else if (b.net > 0.01) headline = `${nameById[a.userId]} deve ${brl(b.net)} para ${nameById[b.userId]}`;
  }

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6">
        <div><h1 className="text-2xl font-bold">Acerto do casal</h1><p className="text-stone-500 text-sm">Despesas compartilhadas de {monthLabel(month)}.</p></div>
        <form className="flex items-center gap-2"><input type="month" name="month" defaultValue={month} className="input w-auto" /><button className="btn-ghost" type="submit">Filtrar</button></form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {settlement.balances.map(bal => (
          <div key={bal.userId} className="card p-5">
            <div className="text-sm text-stone-500">{nameById[bal.userId]}</div>
            <div className="mt-2 text-sm">Pagou: <span className="font-semibold">{brl(bal.paid)}</span></div>
            <div className="text-sm">Parte dele(a): <span className="font-semibold">{brl(bal.owes)}</span></div>
            <div className={`text-sm mt-1 font-semibold ${bal.net>=0?"text-emerald-700":"text-rose-700"}`}>Saldo: {brl(bal.net)}</div>
          </div>
        ))}
        <div className="card p-5 bg-brand-50 border-brand-100">
          <div className="text-sm text-brand-700">Resultado</div>
          <div className="text-xl font-bold text-brand-800 mt-2">{headline}</div>
          <div className="text-xs text-brand-700 mt-2">Baseado em despesas marcadas como “Casa”.</div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold mb-4">Despesas compartilhadas do mês</h2>
        <table className="table">
          <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Quem pagou</th><th className="text-right">Valor</th></tr></thead>
          <tbody>
            {txs.map(t => (
              <tr key={t.id}>
                <td>{new Date(t.date).toLocaleDateString("pt-BR")}</td>
                <td>{t.description}</td>
                <td>{t.category?.name || "—"}</td>
                <td>{t.paidBy?.name || "—"}</td>
                <td className="text-right font-medium text-rose-700">{brl(t.amount)}</td>
              </tr>
            ))}
            {txs.length===0 && <tr><td colSpan={5} className="py-8 text-center text-stone-400">Nenhuma despesa compartilhada no mês.</td></tr>}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
