import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { buildForecast } from "@/lib/forecast";
import { daysUntil } from "@/lib/cards";
import Link from "next/link";

export default async function ProjectionPage({ searchParams }: { searchParams: { days?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id);
  if (!hh) return <div className="p-8">Rode o seed.</div>;
  const days = [30, 60, 90].includes(Number(searchParams.days)) ? Number(searchParams.days) : 30;
  const [accounts, allTx, recurring, autoPlans] = await Promise.all([
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id }, orderBy: { date: "asc" } }),
    prisma.recurringRule.findMany({ where: { householdId: hh.id, active: true } }),
    prisma.investmentAutoPlan.findMany({ where: { householdId: hh.id, active: true }, include: { asset: true } }),
  ]);
  const f = buildForecast({ accounts, allTx: allTx as any, recurring, autoPlans, horizonDays: days });
  const kindLabel: Record<string,string> = { recurring:"Fixo", installment:"Parcela", card:"Fatura", investment:"Aporte", income:"Receita" };

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div><p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Visão antecipada</p><h1 className="page-title">Projeção de saldo</h1><p className="page-sub">Recorrentes, parcelas, faturas de cartão e aportes dos próximos dias.</p></div>
        <div className="flex gap-2">{[30,60,90].map(d=><a key={d} href={`/projection?days=${d}`} className={d===days?"btn-primary":"btn-ghost"}>{d} dias</a>)}</div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Saldo atual (contas)</div><div className="text-2xl font-bold mt-2 money">{brl(f.startBalance)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Entradas previstas</div><div className="text-2xl font-bold mt-2 text-emerald-500 money">+ {brl(f.totalIn)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Saídas previstas</div><div className="text-2xl font-bold mt-2 text-rose-500 money">- {brl(f.totalOut)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Saldo previsto em {days} dias</div><div className={`text-2xl font-bold mt-2 money ${f.endBalance>=0?"text-emerald-500":"text-rose-500"}`}>{brl(f.endBalance)}</div><div className="text-xs text-[var(--muted)] mt-1">Menor ponto: <span className="money">{brl(f.minBalance)}</span>{f.minDate?" • "+new Date(f.minDate).toLocaleDateString("pt-BR"):""}</div></div>
      </div>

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
