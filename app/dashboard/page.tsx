import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getDashboardData, getCurrentMonth } from "@/lib/data";
import { AppShell } from "@/components/AppShell";
import { brl, monthLabel } from "@/lib/format";
import Link from "next/link";
import { ArrowUpRight, ArrowDownRight, Plus, CalendarDays, TrendingUp } from "lucide-react";
import { QuickAddBar } from "@/components/QuickAddBar";
import { AccountAvatar } from "@/components/AccountAvatar";
import { buildInsights } from "@/lib/insights";
import { AlertTriangle, CheckCircle2, Info, CreditCard, CalendarClock, Layers } from "lucide-react";
import { summarizeCards, dueLabel } from "@/lib/cards";
import { buildForecast } from "@/lib/forecast";

export default async function Dashboard({ searchParams }: { searchParams: { month?: string } }) {
  const user = await requireUser();
  const household = await getHouseholdForUser(user.id);
  if (!household) return <div className="p-8">Household não encontrado. Rode <code>npm run db:seed</code>.</div>;
  const month = searchParams.month || getCurrentMonth();
  const data = await getDashboardData(household.id, month);
  const totalBalance = data.accounts.reduce((s,a)=>s+a.balance,0);
  const maxEvo = Math.max(...data.evolution.map(e => Math.max(e.income, e.expense)), 1);
  const [assets, allTx, recurring, autoPlans, debts, scheduledDividends] = await Promise.all([
    prisma.investmentAsset.findMany({ where: { householdId: household.id } }),
    prisma.transaction.findMany({ where: { householdId: household.id }, orderBy: { date: "asc" } }),
    prisma.recurringRule.findMany({ where: { householdId: household.id, active: true } }),
    prisma.investmentAutoPlan.findMany({ where: { householdId: household.id, active: true }, include: { asset: true } }),
    prisma.debt.findMany({ where: { householdId: household.id, status: "ACTIVE" } }),
    prisma.scheduledDividend.findMany({ where: { householdId: household.id, status: "SCHEDULED" }, orderBy: { payDate: "asc" } }),
  ]);
  const investmentValue = assets.reduce((s,a)=>s+a.quantity*a.currentPrice,0);
  const wealth = totalBalance + investmentValue;
  const cards = summarizeCards(data.accounts, allTx);
  const toPay = cards.reduce((s,c)=>s+c.toPay,0);
  const forecast = buildForecast({ accounts: data.accounts, allTx: allTx as any, recurring, autoPlans, horizonDays: 30 });

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Visão geral</p>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-sub">{monthLabel(month)} • seus dados ficam neste dispositivo</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/reports" className="btn-ghost">Relatório do mês</Link>
          <Link href="/transactions" className="btn-primary"><Plus size={16}/> Nova transação</Link>
          <form className="flex items-center gap-2">
            <input type="month" name="month" defaultValue={month} className="input w-auto" />
            <button className="btn-ghost" type="submit">Filtrar</button>
          </form>
        </div>
      </div>

      <div className="mb-6">
        <QuickAddBar month={month} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="card p-6 xl:col-span-2 bg-[var(--card)] dark:bg-[#101312] text-[var(--ink)] dark:text-white border border-[var(--line)] dark:border-[#2a322f] shadow-soft overflow-hidden relative flex flex-col justify-between gap-6">
          <div className="absolute -right-14 -top-14 w-56 h-56 rounded-full bg-[#c9e61a]/[0.14] dark:bg-[#D7F120]/[0.06] pointer-events-none" />
          <div className="absolute right-24 -bottom-16 w-44 h-44 rounded-full bg-black/[0.02] dark:bg-white/[0.03] pointer-events-none" />

          <div className="relative flex flex-col md:flex-row md:items-start md:justify-between gap-6">
            <div>
              <div className="text-[var(--muted)] dark:text-[#9aa7a2] text-sm font-medium">Patrimônio total <span className="opacity-70">(contas + investimentos)</span></div>
              <div className="text-4xl md:text-5xl font-bold mt-2 tracking-tight money text-[#5e7305] dark:text-[#D7F120]">{brl(wealth)}</div>
              <div className="mt-2 text-xs text-[var(--muted)] dark:text-[#9aa7a2] flex items-center gap-2 flex-wrap">
                <span>Resultado do mês:</span>
                <span className={`font-semibold money ${data.net >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {data.net >= 0 ? "+" : ""}{brl(data.net)}
                </span>
                {data.income > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--card2)] dark:bg-white/[0.06] border border-[var(--line)] dark:border-white/[0.08] text-[11px] text-[var(--ink2)] dark:text-[#d7ddda]">
                    {Math.round((data.net / data.income) * 100)}% da receita
                  </span>
                )}
              </div>
            </div>

            <div className="bg-[var(--card2)] dark:bg-white/[0.04] border border-[var(--line)] dark:border-white/[0.08] backdrop-blur rounded-2xl p-4 min-w-[220px]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] dark:text-[#9aa7a2]">Resumo rápido</div>
              <div className="mt-3 space-y-2 text-sm text-[var(--ink)] dark:text-[#e7ecea]">
                <div className="flex justify-between">
                  <span className="text-[var(--muted)] dark:text-[#9aa7a2]">Contas ativas</span>
                  <span className="font-semibold">{data.accounts.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)] dark:text-[#9aa7a2]">Lançamentos no mês</span>
                  <span className="font-semibold">{data.transactions.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted)] dark:text-[#9aa7a2]">Situação</span>
                  <span className={`font-semibold ${data.net >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>{data.net >= 0 ? "Sobrando" : "No vermelho"}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[var(--card2)] dark:bg-white/[0.04] border border-[var(--line)] dark:border-white/[0.08] px-4 py-3.5">
              <div className="text-[var(--muted)] dark:text-[#9aa7a2] text-xs flex items-center gap-1"><ArrowUpRight size={14} className="text-emerald-600 dark:text-emerald-400"/> Receitas do mês</div>
              <div className="text-xl font-semibold mt-1.5 money">{brl(data.income)}</div>
            </div>
            <div className="rounded-2xl bg-[var(--card2)] dark:bg-white/[0.04] border border-[var(--line)] dark:border-white/[0.08] px-4 py-3.5">
              <div className="text-[var(--muted)] dark:text-[#9aa7a2] text-xs flex items-center gap-1"><ArrowDownRight size={14} className="text-rose-600 dark:text-rose-400"/> Despesas do mês</div>
              <div className="text-xl font-semibold mt-1.5 money">{brl(data.expense)}</div>
            </div>
            <div className="rounded-2xl bg-[var(--card2)] dark:bg-white/[0.04] border border-[var(--line)] dark:border-white/[0.08] px-4 py-3.5">
              <div className="text-[var(--muted)] dark:text-[#9aa7a2] text-xs flex items-center gap-1"><TrendingUp size={14} className="text-[#6d8208] dark:text-[#D7F120]"/> Investimentos</div>
              <div className="text-xl font-semibold mt-1.5 money">{brl(investmentValue)}</div>
            </div>
          </div>

          {(() => {
            const safeCash = Math.max(0, totalBalance);
            const safeInv = Math.max(0, investmentValue);
            const base = safeCash + safeInv;
            const cashPct = base > 0 ? Math.round((safeCash / base) * 100) : 50;
            const invPct = base > 0 ? 100 - cashPct : 50;
            return (
              <div className="relative pt-4 border-t border-[var(--line)] dark:border-white/[0.08]">
                <div className="flex items-center justify-between text-xs text-[var(--muted)] dark:text-[#9aa7a2] mb-2 flex-wrap gap-2">
                  <span>Contas: <strong className="text-[var(--ink)] dark:text-white money">{brl(totalBalance)}</strong> ({cashPct}%)</span>
                  <span>Investimentos: <strong className="text-[#5e7305] dark:text-[#D7F120] money">{brl(investmentValue)}</strong> ({invPct}%)</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--line)] dark:bg-white/[0.08] overflow-hidden flex">
                  <div className="h-full bg-emerald-500 dark:bg-emerald-400/80" style={{ width: `${cashPct}%` }} />
                  <div className="h-full bg-[#9bb80e] dark:bg-[#D7F120]" style={{ width: `${invPct}%` }} />
                </div>
              </div>
            );
          })()}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Próximos fixos</h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">Recorrências do mês</p>
            </div>
            <Link href="/recurring" className="text-sm text-[#8aa30d] dark:text-[#D7F120] hover:underline font-medium">Ver</Link>
          </div>
          <div className="space-y-3">
            {data.upcoming.slice(0,7).map((r:any) => (
              <div key={r.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold ${r.isPast?"bg-[var(--card2)] text-[var(--muted)]":"bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120]"}`}>{r.dayOfMonth}</div>
                  <div className="min-w-0">
                    <div className={`text-sm truncate ${r.isPast?"text-[var(--muted)]":"text-[var(--ink)]"}`}>{r.description}</div>
                    <div className="text-[11px] text-[var(--muted)]">{r.isPast?"já passou":"próximo"}</div>
                  </div>
                </div>
                <span className="text-sm text-[var(--ink2)] money">{brl(r.amount)}</span>
              </div>
            ))}
            {data.upcoming.length===0 && <div className="text-sm text-[var(--muted)] py-6 text-center">Nenhuma recorrência cadastrada.</div>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div className="flex items-center gap-2"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><CreditCard size={18}/></div><div><h2 className="font-semibold text-[var(--ink)]">Faturas de cartão</h2><p className="text-xs text-[var(--muted)]">Ciclos abertos e fechados</p></div></div>
            <Link href="/cards" className="text-sm text-[#8aa30d] dark:text-[#D7F120] hover:underline font-medium">Ver</Link>
          </div>
          <div className="space-y-3">
            {cards.slice(0,5).map(c => <div key={c.account.id} className="flex items-center justify-between gap-3 py-1">
              <div className="flex items-center gap-2.5 min-w-0"><AccountAvatar name={c.account.name} icon={c.account.icon} color={c.account.color} type={c.account.type} size="sm" /><div className="min-w-0"><div className="text-sm text-[var(--ink)] truncate">{c.account.name}</div><div className="text-[11px] text-[var(--muted)]">{c.closed ? dueLabel(c.closed.due) : "sem ciclo"}</div></div></div>
              <div className="text-sm font-semibold whitespace-nowrap money text-rose-500">{brl(c.toPay)}</div>
            </div>)}
            {cards.length===0 && <div className="text-sm text-[var(--muted)] py-5 text-center">Nenhum cartão cadastrado.</div>}
          </div>
          {cards.length>0 && <div className="mt-4 pt-3 border-t border-[var(--line)] flex justify-between text-sm"><span className="text-[var(--muted)]">Total a pagar</span><span className="font-bold money text-rose-500">{brl(toPay)}</span></div>}
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div className="flex items-center gap-2"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><CalendarClock size={18}/></div><div><h2 className="font-semibold text-[var(--ink)]">Projeção • 30 dias</h2><p className="text-xs text-[var(--muted)]">Fixos, parcelas, faturas e aportes</p></div></div>
            <Link href="/projection" className="text-sm text-[#8aa30d] dark:text-[#D7F120] hover:underline font-medium">Ver</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-[var(--card2)] p-3"><div className="text-xs text-[var(--muted)]">Saldo previsto</div><div className={`text-lg font-bold mt-1 money ${forecast.endBalance>=0?"text-emerald-500":"text-rose-500"}`}>{brl(forecast.endBalance)}</div></div>
            <div className="rounded-xl bg-[var(--card2)] p-3"><div className="text-xs text-[var(--muted)]">Saídas previstas</div><div className="text-lg font-bold mt-1 text-rose-500 money">{brl(forecast.totalOut)}</div></div>
          </div>
          <div className="mt-3 space-y-2">
            {forecast.events.slice(0,4).map((e,i)=><div key={i} className="flex items-center justify-between gap-2 text-xs"><span className="truncate text-[var(--ink2)]">{new Date(e.date).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})} • {e.label}</span><span className={`money font-medium whitespace-nowrap ${e.amount>=0?"text-emerald-500":"text-rose-500"}`}>{e.amount>=0?"+ ":""}{brl(e.amount)}</span></div>)}
            {forecast.events.length===0 && <div className="text-xs text-[var(--muted)] py-3">Nenhum evento previsto.</div>}
          </div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4 gap-2">
            <div className="flex items-center gap-2"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><Layers size={18}/></div><div><h2 className="font-semibold text-[var(--ink)]">Atalhos</h2><p className="text-xs text-[var(--muted)]">Tudo local, sem nuvem</p></div></div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {[["Ctrl+K","Busca global","/"],["N","Nova transação","/transactions"],["/","Central de comando","#command"],["Faturas","Fechar ciclos","/cards"],["Parcelas","Quitar antecipado","/installments"],["Projeção","Próximos 30 dias","/projection"],["Carteira","BTC + B3","/investments"],["Regras","Categorização","/categories"]].map(([k,label,href])=><Link key={k} href={href} className="rounded-xl bg-[var(--card2)] hover:bg-[var(--accent-soft)] px-3 py-2.5 transition flex flex-col gap-0.5"><span className="text-xs font-semibold text-[#8aa30d] dark:text-[#D7F120]">{k}</span><span className="text-xs text-[var(--ink2)] truncate">{label}</span></Link>)}
          </div>
        </div>
      </div>

      {(() => {
        const insights = buildInsights({
          month,
          income: data.income,
          expense: data.expense,
          net: data.net,
          budgetRows: data.budgetRows as any,
          upcoming: data.upcoming as any,
          transactions: data.transactions as any,
          byCategory: data.byCategory as any,
          prevByCategory: (data as any).prevByCategory || {},
          totalBalance,
          cards: cards.map(c => ({ name: c.account.name, toPay: c.toPay, closedDue: c.closed?.due || null })),
          debts,
          scheduledDividends,
        });
        const iconFor = (tone:string) => tone==="bad" ? <AlertTriangle size={16} className="text-rose-500"/> : tone==="warn" ? <AlertTriangle size={16} className="text-amber-500"/> : tone==="good" ? <CheckCircle2 size={16} className="text-emerald-500"/> : <Info size={16} className="text-sky-500"/>;
        const borderFor = (tone:string) => tone==="bad" ? "border-rose-500/20 bg-rose-500/5" : tone==="warn" ? "border-amber-500/20 bg-amber-500/5" : tone==="good" ? "border-emerald-500/20 bg-emerald-500/5" : "border-sky-500/20 bg-sky-500/5";
        return (
          <div className="card p-5 mb-6">
            <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
              <div>
                <h2 className="font-semibold text-[var(--ink)]">Merece atenção</h2>
                <p className="text-xs text-[var(--muted)] mt-0.5">Insights locais sobre seu mês (sem nuvem)</p>
              </div>
              <span className="pill">{insights.length} {insights.length===1?"ponto":"pontos"}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {insights.map((ins, i) => (
                <div key={i} className={`rounded-xl border px-4 py-3 ${borderFor(ins.tone)}`}>
                  <div className="flex items-start gap-2">
                    <div className="mt-0.5 shrink-0">{iconFor(ins.tone)}</div>
                    <div>
                      <div className="text-sm font-medium text-[var(--ink)]">{ins.title}</div>
                      <div className="text-xs text-[var(--muted)] mt-1 leading-relaxed">{ins.detail}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Evolução dos últimos 6 meses</h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">Receitas x despesas</p>
            </div>
            <div className="text-xs text-[var(--muted)] flex gap-3"><span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500/100 inline-block"/>Receita</span><span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-400/50 inline-block"/>Despesa</span></div>
          </div>
          <div className="grid grid-cols-6 gap-4 items-end h-52 px-2">
            {data.evolution.map(e => (
              <div key={e.month} className="flex flex-col items-center gap-2 h-full justify-end">
                <div className="w-full flex gap-1.5 items-end justify-center h-40">
                  <div className="w-5 bg-[#D7F120] rounded-t-md" style={{height:`${Math.max((e.income/maxEvo)*100, 3)}%`}} title={`Receita ${brl(e.income)}`} />
                  <div className="w-5 bg-rose-400/50 rounded-t-md" style={{height:`${Math.max((e.expense/maxEvo)*100, 3)}%`}} title={`Despesa ${brl(e.expense)}`} />
                </div>
                <div className="text-[11px] text-[var(--muted)] capitalize font-medium">{e.label}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-3 text-xs border-t border-[var(--line)] pt-4">
            {data.evolution.slice(-3).map(e => (
              <div key={e.month} className="flex justify-between rounded-xl bg-[var(--card2)] px-3 py-2"><span className="capitalize text-[var(--muted)]">{e.label}</span><span className={`${e.net>=0?"text-emerald-500":"text-rose-500"} font-semibold money`}>{brl(e.net)}</span></div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Orçamentos do mês</h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">Limite x gasto</p>
            </div>
            <Link href="/budgets" className="text-sm text-[#8aa30d] dark:text-[#D7F120] hover:underline font-medium">Ver</Link>
          </div>
          <div className="space-y-4">
            {data.budgetRows.slice(0,6).map(b => (
              <div key={b.id}>
                <div className="flex justify-between text-sm mb-1.5"><span className="text-[var(--ink2)]">{b.name}</span><span className={b.pct>100?"text-rose-500 font-medium":"text-[var(--muted)]"}><span className="money">{brl(b.spent)}</span> / <span className="money">{brl(b.limit)}</span></span></div>
                <div className="h-2.5 bg-[var(--card2)] rounded-full overflow-hidden"><div className={`h-full rounded-full ${b.pct>100?"bg-rose-500/100":b.pct>80?"bg-amber-500":"bg-emerald-500/100"}`} style={{width:`${Math.min(b.pct,100)}%`}} /></div>
              </div>
            ))}
            {data.budgetRows.length === 0 && <div className="text-sm text-[var(--muted)] py-6 text-center">Nenhum orçamento definido.</div>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="card p-5">
          <div className="mb-4">
            <h2 className="font-semibold text-[var(--ink)]">Gastos por categoria</h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">Onde seu dinheiro foi no mês</p>
          </div>
          <div className="space-y-4">
            {data.byCategory.slice(0,6).map(c => {
              const pct = data.expense ? Math.round((c.value / data.expense) * 100) : 0;
              return (
                <div key={c.name}>
                  <div className="flex justify-between text-sm mb-1.5"><span className="text-[var(--ink2)]">{c.name}</span><span className="text-[var(--muted)]"><span className="money">{brl(c.value)}</span> <span className="text-[var(--muted)]">({pct}%)</span></span></div>
                  <div className="h-2.5 bg-[var(--card2)] rounded-full overflow-hidden"><div className="h-full rounded-full" style={{width:`${pct}%`, backgroundColor:c.color}} /></div>
                </div>
              );
            })}
            {data.byCategory.length === 0 && <div className="text-sm text-[var(--muted)] py-6 text-center">Sem despesas no mês.</div>}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h2 className="font-semibold text-[var(--ink)]">Maiores despesas</h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">Os maiores gastos do período</p>
          </div>
          <div className="space-y-3">
            {data.topExpenses.map(t => (
              <div key={t.id} className="flex items-center justify-between gap-3 py-1">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-rose-500/100/10 text-rose-500 flex items-center justify-center shrink-0"><ArrowDownRight size={16}/></div>
                  <div className="min-w-0">
                    <div className="text-sm truncate text-[var(--ink)]">{t.description}</div>
                    <div className="text-xs text-[var(--muted)]">{new Date(t.date).toLocaleDateString("pt-BR")} • {t.category?.name || "Sem categoria"}</div>
                  </div>
                </div>
                <div className="text-sm font-semibold text-rose-500 whitespace-nowrap money">{brl(t.amount)}</div>
              </div>
            ))}
            {data.topExpenses.length===0 && <div className="text-sm text-[var(--muted)] py-6 text-center">Sem despesas.</div>}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h2 className="font-semibold text-[var(--ink)]">Contas</h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">Saldos atuais por conta</p>
          </div>
                    <div className="space-y-3">
            {data.accounts.slice(0,6).map((a:any) => (
              <div key={a.id} className="flex items-center justify-between gap-3 py-1">
                <div className="flex items-center gap-3 min-w-0">
                  <AccountAvatar name={a.name} icon={a.icon} color={a.color} type={a.type} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm truncate text-[var(--ink)]">{a.name}</div>
                    <div className="text-xs text-[var(--muted)]">{a.type}</div>
                  </div>
                </div>
                <div className={`text-sm font-semibold whitespace-nowrap money ${a.balance>=0?"text-[var(--ink)]":"text-rose-500"}`}>{brl(a.balance)}</div>
              </div>
            ))}
            {data.accounts.length===0 && <div className="text-sm text-[var(--muted)] py-6 text-center">Nenhuma conta.</div>}
          </div>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-semibold text-[var(--ink)]">Últimas transações</h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">Lançamentos recentes do mês</p>
          </div>
          <Link href="/transactions" className="text-sm text-[#8aa30d] dark:text-[#D7F120] hover:underline font-medium">Ver todas</Link>
        </div>
        <div className="overflow-auto">
          <table className="table">
            <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Conta</th><th className="text-right">Valor</th></tr></thead>
            <tbody>
              {data.transactions.slice(0,10).map(t => (
                <tr key={t.id}>
                  <td className="text-[var(--muted)] whitespace-nowrap">{new Date(t.date).toLocaleDateString("pt-BR")}</td>
                  <td className="font-medium text-[var(--ink)]">{t.description}</td>
                  <td><span className="pill">{t.category?.name || "—"}</span></td>
                  <td className="text-[var(--muted)]">{t.account.name}</td>
                  <td className={`text-right font-semibold whitespace-nowrap ${t.type === "INCOME" ? "text-emerald-500" : t.type === "EXPENSE" ? "text-rose-500" : "text-[var(--ink2)]"}`}>
                    <span className="money">{t.type === "EXPENSE" ? "- " : t.type === "INCOME" ? "+ " : ""}{brl(t.amount)}</span>
                  </td>
                </tr>
              ))}
              {data.transactions.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-[var(--muted)]">Nenhuma transação no mês.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
