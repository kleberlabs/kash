import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { getDashboardData, getCurrentMonth } from "@/lib/data";
import { AppShell } from "@/components/AppShell";
import { StatCard } from "@/components/StatCard";
import { brl, monthLabel } from "@/lib/format";
import { calcSettlement } from "@/lib/couple";
import Link from "next/link";

export default async function Dashboard({ searchParams }: { searchParams: { month?: string } }) {
  const user = await requireUser();
  const household = await getHouseholdForUser(user.id);
  if (!household) return <div className="p-8">Household não encontrado. Rode <code>npm run db:seed</code>.</div>;
  const month = searchParams.month || getCurrentMonth();
  const data = await getDashboardData(household.id, month);
  const memberIds = data.members.map(m => m.userId);
  const nameById = Object.fromEntries(data.members.map(m => [m.userId, m.user.name]));
  const settlement = calcSettlement(data.transactions.map(t => ({ amount: t.amount, paidById: t.paidById, scope: t.scope, type: t.type, splits: t.splits })), memberIds);
  const totalBalance = data.accounts.reduce((s,a)=>s+a.balance,0);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-stone-500 text-sm">Visão geral de {monthLabel(month)} • {household.name}</p>
        </div>
        <form className="flex items-center gap-2">
          <input type="month" name="month" defaultValue={month} className="input w-auto" />
          <button className="btn-ghost" type="submit">Filtrar</button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="Saldo total (contas)" value={brl(totalBalance)} tone={totalBalance >= 0 ? "blue" : "red"} />
        <StatCard label="Receitas do mês" value={brl(data.income)} tone="green" />
        <StatCard label="Despesas do mês" value={brl(data.expense)} tone="red" />
        <StatCard label="Resultado do mês" value={brl(data.net)} tone={data.net >= 0 ? "green" : "red"} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Últimas transações</h2>
            <Link href="/transactions" className="text-sm text-brand-700 hover:underline">Ver todas</Link>
          </div>
          <table className="table">
            <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Escopo</th><th className="text-right">Valor</th></tr></thead>
            <tbody>
              {data.transactions.slice(0,10).map(t => (
                <tr key={t.id}>
                  <td>{new Date(t.date).toLocaleDateString("pt-BR")}</td>
                  <td>{t.description}</td>
                  <td>{t.category?.name || "—"}</td>
                  <td><span className="text-xs px-2 py-1 rounded-full bg-stone-100">{t.scope === "SHARED" ? "Casa" : "Pessoal"}</span></td>
                  <td className={`text-right font-medium ${t.type === "INCOME" ? "text-emerald-700" : t.type === "EXPENSE" ? "text-rose-700" : "text-stone-700"}`}>
                    {t.type === "EXPENSE" ? "-" : ""}{brl(t.amount)}
                  </td>
                </tr>
              ))}
              {data.transactions.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-stone-400">Nenhuma transação no mês.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="space-y-6">
          <div className="card p-5">
            <h2 className="font-semibold mb-3">Acerto do casal</h2>
            <div className="space-y-2 text-sm">
              {settlement.balances.map(b => (
                <div key={b.userId} className="flex justify-between">
                  <span>{nameById[b.userId] || b.userId}</span>
                  <span className="text-stone-500">pagou {brl(b.paid)} / devia {brl(b.owes)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 p-3 rounded-xl bg-brand-50 text-brand-700 text-sm font-medium">
              {settlement.balances.length === 2 ? (() => {
                const [a,b] = settlement.balances; const na=nameById[a.userId]; const nb=nameById[b.userId];
                if (a.net > 0.01) return `${nb} deve ${brl(a.net)} para ${na}`;
                if (b.net > 0.01) return `${na} deve ${brl(b.net)} para ${nb}`;
                return "Tudo equilibrado neste mês.";
              })() : settlement.message}
            </div>
            <Link href="/couple" className="text-sm text-brand-700 hover:underline mt-3 inline-block">Ver detalhe</Link>
          </div>

          <div className="card p-5">
            <h2 className="font-semibold mb-3">Gastos por categoria</h2>
            <div className="space-y-3">
              {data.byCategory.slice(0,6).map(c => {
                const pct = data.expense ? Math.round((c.value / data.expense) * 100) : 0;
                return (
                  <div key={c.name}>
                    <div className="flex justify-between text-sm mb-1"><span>{c.name}</span><span className="text-stone-500">{brl(c.value)}</span></div>
                    <div className="h-2 bg-stone-100 rounded-full overflow-hidden"><div className="h-full rounded-full" style={{width:`${pct}%`, backgroundColor:c.color}} /></div>
                  </div>
                );
              })}
              {data.byCategory.length === 0 && <div className="text-sm text-stone-400">Sem despesas no mês.</div>}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
