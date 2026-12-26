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
  const maxEvo = Math.max(...data.evolution.map(e => Math.max(e.income, e.expense)), 1);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-stone-500 text-sm">Visão geral de {monthLabel(month)} • {household.name}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/transactions?new=1" className="btn-primary">+ Nova transação</Link>
          <form className="flex items-center gap-2">
            <input type="month" name="month" defaultValue={month} className="input w-auto" />
            <button className="btn-ghost" type="submit">Filtrar</button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="Saldo total (contas)" value={brl(totalBalance)} tone={totalBalance >= 0 ? "blue" : "red"} hint={`${data.accounts.length} contas ativas`} />
        <StatCard label="Receitas do mês" value={brl(data.income)} tone="green" />
        <StatCard label="Despesas do mês" value={brl(data.expense)} tone="red" />
        <StatCard label="Resultado do mês" value={brl(data.net)} tone={data.net >= 0 ? "green" : "red"} hint={data.net >= 0 ? "Sobrando no mês" : "No vermelho no mês"} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Evolução (6 meses)</h2>
            <div className="text-xs text-stone-400 flex gap-3"><span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"/>Receita</span><span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400 inline-block"/>Despesa</span></div>
          </div>
          <div className="grid grid-cols-6 gap-3 items-end h-44">
            {data.evolution.map(e => (
              <div key={e.month} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="w-full flex gap-1 items-end justify-center h-36">
                  <div className="w-4 bg-emerald-400 rounded-t" style={{height:`${Math.max((e.income/maxEvo)*100, 2)}%`}} title={`Receita ${brl(e.income)}`} />
                  <div className="w-4 bg-rose-300 rounded-t" style={{height:`${Math.max((e.expense/maxEvo)*100, 2)}%`}} title={`Despesa ${brl(e.expense)}`} />
                </div>
                <div className="text-[11px] text-stone-500 capitalize">{e.label}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-stone-500 border-t pt-3">
            {data.evolution.slice(-3).map(e => (
              <div key={e.month} className="flex justify-between"><span className="capitalize">{e.label}</span><span className={e.net>=0?"text-emerald-700":"text-rose-700"}>{brl(e.net)}</span></div>
            ))}
          </div>
        </div>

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
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3"><h2 className="font-semibold">Orçamentos do mês</h2><Link href="/budgets" className="text-sm text-brand-700 hover:underline">Ver</Link></div>
          <div className="space-y-3">
            {data.budgetRows.slice(0,6).map(b => (
              <div key={b.id}>
                <div className="flex justify-between text-sm mb-1"><span>{b.name}</span><span className={b.pct>100?"text-rose-700":"text-stone-500"}>{brl(b.spent)} / {brl(b.limit)}</span></div>
                <div className="h-2 bg-stone-100 rounded-full overflow-hidden"><div className={`h-full rounded-full ${b.pct>100?"bg-rose-500":b.pct>80?"bg-amber-500":"bg-emerald-500"}`} style={{width:`${Math.min(b.pct,100)}%`}} /></div>
              </div>
            ))}
            {data.budgetRows.length === 0 && <div className="text-sm text-stone-400">Nenhum orçamento definido.</div>}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3"><h2 className="font-semibold">Próximos fixos</h2><Link href="/recurring" className="text-sm text-brand-700 hover:underline">Ver</Link></div>
          <div className="space-y-2">
            {data.upcoming.slice(0,6).map((r:any) => (
              <div key={r.id} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-semibold ${r.isPast?"bg-stone-100 text-stone-400":"bg-brand-50 text-brand-700"}`}>{r.dayOfMonth}</span>
                  <span className={r.isPast?"text-stone-400":""}>{r.description}</span>
                </div>
                <span className="text-stone-500">{brl(r.amount)}</span>
              </div>
            ))}
            {data.upcoming.length===0 && <div className="text-sm text-stone-400">Nenhuma recorrência.</div>}
          </div>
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

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Últimas transações</h2>
            <Link href="/transactions" className="text-sm text-brand-700 hover:underline">Ver todas</Link>
          </div>
          <table className="table">
            <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Conta</th><th>Escopo</th><th className="text-right">Valor</th></tr></thead>
            <tbody>
              {data.transactions.slice(0,10).map(t => (
                <tr key={t.id}>
                  <td>{new Date(t.date).toLocaleDateString("pt-BR")}</td>
                  <td>{t.description}</td>
                  <td>{t.category?.name || "—"}</td>
                  <td className="text-stone-500">{t.account.name}</td>
                  <td><span className="text-xs px-2 py-1 rounded-full bg-stone-100">{t.scope === "SHARED" ? "Casa" : "Pessoal"}</span></td>
                  <td className={`text-right font-medium ${t.type === "INCOME" ? "text-emerald-700" : t.type === "EXPENSE" ? "text-rose-700" : "text-stone-700"}`}>
                    {t.type === "EXPENSE" ? "-" : ""}{brl(t.amount)}
                  </td>
                </tr>
              ))}
              {data.transactions.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-stone-400">Nenhuma transação no mês.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold mb-3">Maiores despesas do mês</h2>
          <div className="space-y-3">
            {data.topExpenses.map(t => (
              <div key={t.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm truncate">{t.description}</div>
                  <div className="text-xs text-stone-400">{new Date(t.date).toLocaleDateString("pt-BR")} • {t.category?.name || "Sem categoria"}</div>
                </div>
                <div className="text-sm font-medium text-rose-700 whitespace-nowrap">{brl(t.amount)}</div>
              </div>
            ))}
            {data.topExpenses.length===0 && <div className="text-sm text-stone-400">Sem despesas.</div>}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
