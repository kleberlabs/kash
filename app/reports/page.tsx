import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { getDashboardData, getCurrentMonth } from "@/lib/data";
import { AppShell } from "@/components/AppShell";
import { brl, monthLabel } from "@/lib/format";
import Link from "next/link";
import { PrintButton } from "@/components/PrintButton";

export default async function ReportsPage({ searchParams }: { searchParams: { month?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id);
  if (!hh) return <div className="p-8">Rode o seed.</div>;
  const month = searchParams.month || getCurrentMonth();
  const [y,m] = month.split("-").map(Number);
  const prev = new Date(y, m-2, 1);
  const prevMonth = `${prev.getFullYear()}-${String(prev.getMonth()+1).padStart(2,"0")}`;
  const [cur, before] = await Promise.all([getDashboardData(hh.id, month), getDashboardData(hh.id, prevMonth)]);
  const deltaIncome = cur.income - before.income;
  const deltaExpense = cur.expense - before.expense;
  const pct = (a:number,b:number) => b>0 ? `${(((a-b)/b)*100).toFixed(1)}%` : "—";
  const maxCat = Math.max(...cur.byCategory.map(c=>c.value), 1);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div><p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Fechamento</p><h1 className="page-title">Relatório do mês</h1><p className="page-sub">{monthLabel(month)} • comparativo com {monthLabel(prevMonth)}</p></div>
        <div className="flex gap-2 flex-wrap print:hidden">
          <form className="flex items-center gap-2"><input type="month" name="month" defaultValue={month} className="input w-auto"/><button className="btn-ghost" type="submit">Filtrar</button></form>
          <PrintButton />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Receitas</div><div className="text-2xl font-bold mt-2 text-emerald-500 money">{brl(cur.income)}</div><div className="text-xs text-[var(--muted)] mt-2">vs mês anterior: {deltaIncome>=0?"+":""}{brl(deltaIncome)} ({pct(cur.income,before.income)})</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Despesas</div><div className="text-2xl font-bold mt-2 text-rose-500 money">{brl(cur.expense)}</div><div className="text-xs text-[var(--muted)] mt-2">vs mês anterior: {deltaExpense>=0?"+":""}{brl(deltaExpense)} ({pct(cur.expense,before.expense)})</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Resultado</div><div className={`text-2xl font-bold mt-2 money ${cur.net>=0?"text-emerald-500":"text-rose-500"}`}>{brl(cur.net)}</div><div className="text-xs text-[var(--muted)] mt-2">Taxa de poupança: {cur.income>0 ? ((cur.net/cur.income)*100).toFixed(1) : "0"}%</div></div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        <div className="card p-5">
          <h2 className="font-semibold text-[var(--ink)] mb-4">Gastos por categoria</h2>
          <div className="space-y-4">
            {cur.byCategory.map(c => {
              const prevVal = before.byCategory.find(x=>x.name===c.name)?.value || 0;
              const share = cur.expense>0 ? (c.value/cur.expense)*100 : 0;
              return <div key={c.name}>
                <div className="flex justify-between text-sm mb-1.5"><span className="text-[var(--ink2)]">{c.name}</span><span className="text-[var(--muted)]"><span className="money">{brl(c.value)}</span> ({share.toFixed(0)}%) <span className="text-[11px]">{prevVal>0?` • ${c.value>=prevVal?"+":""}${pct(c.value,prevVal)} vs ant.`:""}</span></span></div>
                <div className="h-2.5 bg-[var(--card2)] rounded-full overflow-hidden"><div className="h-full rounded-full" style={{width:`${(c.value/maxCat)*100}%`, backgroundColor:c.color}} /></div>
              </div>;
            })}
            {cur.byCategory.length===0 && <div className="text-sm text-[var(--muted)] py-6 text-center">Sem despesas no mês.</div>}
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold text-[var(--ink)] mb-4">Orçamentos</h2>
          <div className="space-y-4">
            {cur.budgetRows.map(b => <div key={b.id}>
              <div className="flex justify-between text-sm mb-1.5"><span className="text-[var(--ink2)]">{b.name}</span><span className={b.pct>100?"text-rose-500 font-medium":"text-[var(--muted)]"}><span className="money">{brl(b.spent)}</span> / <span className="money">{brl(b.limit)}</span> ({Math.round(b.pct)}%)</span></div>
              <div className="h-2.5 bg-[var(--card2)] rounded-full overflow-hidden"><div className={`h-full rounded-full ${b.pct>100?"bg-rose-500":b.pct>80?"bg-amber-500":"bg-emerald-500"}`} style={{width:`${Math.min(b.pct,100)}%`}} /></div>
            </div>)}
            {cur.budgetRows.length===0 && <div className="text-sm text-[var(--muted)] py-6 text-center">Nenhum orçamento definido.</div>}
          </div>
          <div className="mt-6 pt-4 border-t border-[var(--line)] text-sm space-y-2">
            <div className="text-[var(--muted)] font-medium">Saldo final das contas</div>
            <div className="text-2xl font-bold money">{brl(cur.accounts.reduce((s,a)=>s+a.balance,0))}</div>
            <div className="text-xs text-[var(--muted)]">{cur.accounts.length} contas ativas • {cur.transactions.length} lançamentos no mês</div>
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="font-semibold text-[var(--ink)] mb-4">Principais despesas</h2>
        <table className="table"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Conta</th><th className="text-right">Valor</th></tr></thead><tbody>
          {cur.topExpenses.map(t=><tr key={t.id}><td className="text-[var(--muted)]">{new Date(t.date).toLocaleDateString("pt-BR")}</td><td className="font-medium">{t.description}</td><td>{t.category?.name||"—"}</td><td className="text-[var(--muted)]">{t.account?.name}</td><td className="text-right font-semibold text-rose-500 money">{brl(t.amount)}</td></tr>)}
          {cur.topExpenses.length===0 && <tr><td colSpan={5} className="py-8 text-center text-[var(--muted)]">Sem despesas.</td></tr>}
        </tbody></table>
        <div className="mt-4 print:hidden"><Link href="/transactions" className="text-sm text-[#8aa30d] dark:text-[#D7F120] hover:underline">Ver todas as transações →</Link></div>
      </div>
    </AppShell>
  );
}
