import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthLabel } from "@/lib/format";
import { buildForecast, calcEmergencyReserve, buildMonthlyProjectionSummary } from "@/lib/forecast";
import { daysUntil } from "@/lib/cards";
import Link from "next/link";

const HORIZONS = [
  { days: 30, label: "30d" },
  { days: 60, label: "60d" },
  { days: 90, label: "90d" },
  { days: 180, label: "6 meses" },
  { days: 365, label: "12 meses" },
];

export default async function ProjectionPage({ searchParams }: { searchParams: { days?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id);
  if (!hh) return <div className="p-8">Rode o seed.</div>;
  const days = [30, 60, 90, 180, 365].includes(Number(searchParams.days)) ? Number(searchParams.days) : 30;
  const [accounts, allTx, recurring, autoPlans, goals, recurringSkips] = await Promise.all([
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id }, orderBy: { date: "asc" } }),
    prisma.recurringRule.findMany({ where: { householdId: hh.id, active: true } }),
    prisma.investmentAutoPlan.findMany({ where: { householdId: hh.id, active: true }, include: { asset: true } }),
    prisma.goal.findMany({ where: { householdId: hh.id }, orderBy: { createdAt: "asc" } }),
    prisma.recurringSkip.findMany({ where: { householdId: hh.id }, select: { recurringRuleId: true, month: true } }),
  ]);
  const f = buildForecast({ accounts, allTx: allTx as any, recurring, autoPlans, skippedRuleMonths: recurringSkips, horizonDays: days });
  const reserve = calcEmergencyReserve({ liquidBalance: f.startBalance, allTx });
  const monthlySummary = buildMonthlyProjectionSummary(f);
  const goalsCurrent = goals.reduce((s, g) => s + g.currentAmount, 0);
  const goalsTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const goalsPct = goalsTarget > 0 ? Math.min(100, (goalsCurrent / goalsTarget) * 100) : 0;
  const kindLabel: Record<string,string> = { recurring:"Fixo", installment:"Parcela", card:"Fatura", investment:"Aporte", income:"Receita" };

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div><p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Visão antecipada</p><h1 className="page-title">Projeção de saldo</h1><p className="page-sub">Recorrentes, parcelas, faturas de cartão, aportes e reserva de emergência.</p></div>
        <div className="flex gap-2 flex-wrap">{HORIZONS.map(h=><a key={h.days} href={`/projection?days=${h.days}`} className={h.days===days?"btn-primary":"btn-ghost"}>{h.label}</a>)}</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Saldo atual (contas)</div><div className="text-2xl font-bold mt-2 money">{brl(f.startBalance)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Entradas previstas</div><div className="text-2xl font-bold mt-2 text-emerald-500 money">+ {brl(f.totalIn)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Saídas previstas</div><div className="text-2xl font-bold mt-2 text-rose-500 money">- {brl(f.totalOut)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Saldo previsto em {days} dias</div><div className={`text-2xl font-bold mt-2 money ${f.endBalance>=0?"text-emerald-500":"text-rose-500"}`}>{brl(f.endBalance)}</div><div className="text-xs text-[var(--muted)] mt-1">Menor ponto: <span className="money">{brl(f.minBalance)}</span>{f.minDate?" • "+new Date(f.minDate).toLocaleDateString("pt-BR"):""}</div></div>
      </div>

      <div className={`grid grid-cols-1 ${goals.length > 0 ? "lg:grid-cols-2" : ""} gap-4 mb-6`}>
        <div className="card p-5">
          <div className="flex items-start justify-between gap-3 mb-3 flex-wrap">
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Reserva de emergência</h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">Baseada na média de despesas dos últimos 3 meses</p>
            </div>
            {reserve.avgMonthlyExpense > 0 && reserve.gapTo6Months <= 0 ? (
              <span className="pill text-emerald-500">Reserva de 6 meses atingida!</span>
            ) : (
              <span className="pill">Meta: 6 meses</span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div className="rounded-xl bg-[var(--card2)] p-3">
              <div className="text-xs text-[var(--muted)]">Cobertura hoje</div>
              <div className={`text-lg font-bold mt-1 money ${reserve.reserveMonths >= 6 ? "text-emerald-500" : reserve.reserveMonths >= 3 ? "text-amber-500" : "text-rose-500"}`}>{reserve.reserveMonths.toFixed(1)} meses</div>
            </div>
            <div className="rounded-xl bg-[var(--card2)] p-3">
              <div className="text-xs text-[var(--muted)]">Média mensal</div>
              <div className="text-lg font-bold mt-1 money text-[var(--ink)]">{brl(reserve.avgMonthlyExpense)}</div>
            </div>
            <div className="rounded-xl bg-[var(--card2)] p-3">
              <div className="text-xs text-[var(--muted)]">Meta (6 meses)</div>
              <div className="text-lg font-bold mt-1 money text-[var(--ink)]">{brl(reserve.target6Months)}</div>
            </div>
            <div className="rounded-xl bg-[var(--card2)] p-3">
              <div className="text-xs text-[var(--muted)]">{reserve.gapTo6Months > 0 ? "Falta" : "Excedente"}</div>
              <div className={`text-lg font-bold mt-1 money ${reserve.gapTo6Months > 0 ? "text-rose-500" : "text-emerald-500"}`}>{reserve.gapTo6Months > 0 ? brl(reserve.gapTo6Months) : brl(Math.max(0, f.startBalance - reserve.target6Months))}</div>
            </div>
          </div>
        </div>

        {goals.length > 0 && (
          <div className="card p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h2 className="font-semibold text-[var(--ink)]">Metas ({goals.length})</h2>
                <p className="text-xs text-[var(--muted)] mt-0.5">Progresso consolidado dos seus objetivos</p>
              </div>
              <Link href="/goals" className="text-xs font-medium text-[#8aa30d] dark:text-[#D7F120] hover:underline">Ver metas →</Link>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <div className="text-2xl font-bold money text-[var(--ink)]">{brl(goalsCurrent)} <span className="text-sm font-normal text-[var(--muted)]">/ {brl(goalsTarget)}</span></div>
                <span className="text-sm font-semibold money text-[#8aa30d] dark:text-[#D7F120]">{Math.round(goalsPct)}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-[var(--card2)] overflow-hidden">
                <div className="h-full rounded-full bg-[#8aa30d] dark:bg-[#D7F120] transition-all" style={{ width: `${goalsPct}%` }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {monthlySummary.length > 1 && (
        <div className="card p-5 mb-6 overflow-auto">
          <div className="mb-3">
            <h2 className="font-semibold text-[var(--ink)]">Resumo mês a mês</h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">Evolução prevista de entradas, saídas e saldo acumulado</p>
          </div>
          <table className="table">
            <thead><tr><th>Mês</th><th className="text-right">Entradas</th><th className="text-right">Saídas</th><th className="text-right">Resultado</th><th className="text-right">Saldo acumulado</th></tr></thead>
            <tbody>
              {monthlySummary.map(ms => (
                <tr key={ms.month}>
                  <td className="font-medium text-[var(--ink)] capitalize">{monthLabel(ms.month)}</td>
                  <td className="text-right money text-emerald-500">+ {brl(ms.inflow)}</td>
                  <td className="text-right money text-rose-500">- {brl(ms.outflow)}</td>
                  <td className={`text-right font-semibold money ${ms.net >= 0 ? "text-emerald-500" : "text-rose-500"}`}>{ms.net >= 0 ? "+ " : ""}{brl(ms.net)}</td>
                  <td className={`text-right font-semibold money ${ms.endBalance >= 0 ? "text-[var(--ink)]" : "text-rose-500"}`}>{brl(ms.endBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div><h2 className="font-semibold text-[var(--ink)]">Linha do tempo</h2><p className="text-xs text-[var(--muted)] mt-0.5">{f.events.length} evento(s) previsto(s) • não duplica lançamentos já criados</p></div>
          <div className="flex gap-3 text-xs flex-wrap">
            <Link href="/recurring" className="text-[#8aa30d] dark:text-[#D7F120] hover:underline">Recorrentes</Link>
            <Link href="/installments" className="text-[#8aa30d] dark:text-[#D7F120] hover:underline">Parcelamentos</Link>
            <Link href="/cards" className="text-[#8aa30d] dark:text-[#D7F120] hover:underline">Faturas</Link>
          </div>
        </div>
        <table className="table"><thead><tr><th>Data</th><th>Em</th><th>Tipo</th><th>Descrição</th><th className="text-right">Valor</th><th className="text-right">Saldo após</th></tr></thead><tbody>
          {(() => {
            let running = f.startBalance;
            return f.events.map((e,i) => {
              running += e.amount;
              const d = daysUntil(e.date);
              return <tr key={i}>
                <td className="whitespace-nowrap text-[var(--muted)]">{new Date(e.date).toLocaleDateString("pt-BR")} <span className="text-[11px]">({d===0?"hoje":`em ${d}d`})</span></td>
                <td><span className="pill text-[11px]">{kindLabel[e.kind]||e.kind}</span></td>
                <td className="text-xs text-[var(--muted)]">{e.detail || "—"}</td>
                <td className="font-medium text-[var(--ink)]">{e.label}</td>
                <td className={`text-right font-semibold money ${e.amount>=0?"text-emerald-500":"text-rose-500"}`}>{e.amount>=0?"+ ":""}{brl(e.amount)}</td>
                <td className={`text-right money ${running<0?"text-rose-500":"text-[var(--ink2)]"}`}>{brl(running)}</td>
              </tr>;
            });
          })()}
          {f.events.length===0 && <tr><td colSpan={6} className="py-10 text-center text-[var(--muted)]">Nenhum evento previsto neste período. Cadastre recorrentes ou parcelamentos para ver a projeção.</td></tr>}
        </tbody></table>
      </div>
    </AppShell>
  );
}
