import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { PiggyBank, AlertTriangle, CheckCircle2 } from "lucide-react";

async function upsertBudget(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const month = String(formData.get("month"));
  const categoryId = String(formData.get("categoryId"));
  const limitRaw = String(formData.get("limit")||"").trim();
  const pctRaw = String(formData.get("pctOfIncome")||"").trim();
  let limit = limitRaw ? Math.max(0, Number(limitRaw.replace(",","."))) : 0;
  const pctOfIncome = pctRaw ? Math.max(0, Number(pctRaw.replace(",","."))) : 0;
  if (limit <= 0 && pctOfIncome > 0) {
    const [y, m] = month.split("-").map(Number);
    const start = new Date(y, m - 1, 1); const end = new Date(y, m, 0, 23, 59, 59);
    const agg = await prisma.transaction.aggregate({
      where: { householdId: hh.id, type: "INCOME", date: { gte: start, lte: end } },
      _sum: { amount: true },
    });
    const income = agg._sum.amount || 0;
    limit = +(income * (pctOfIncome / 100)).toFixed(2);
  }
  if (limit < 0) return;
  await prisma.budget.upsert({
    where: { householdId_categoryId_month: { householdId: hh.id, categoryId, month } },
    update: { limit },
    create: { householdId: hh.id, categoryId, month, limit },
  });
  revalidatePath("/budgets"); revalidatePath("/dashboard");
}

export default async function BudgetsPage({ searchParams }: { searchParams: { month?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const month = searchParams.month || monthKey(new Date());
  const [y,m] = month.split("-").map(Number);
  const start = new Date(y,m-1,1); const end = new Date(y,m,0,23,59,59);
  const [categories, budgets, txs, incomeTxs] = await Promise.all([
    prisma.category.findMany({ where: { householdId: hh.id, type: "EXPENSE" }, orderBy: { name: "asc" } }),
    prisma.budget.findMany({ where: { householdId: hh.id, month }, include: { category: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id, type: "EXPENSE", date: { gte: start, lte: end } } }),
    prisma.transaction.findMany({ where: { householdId: hh.id, type: "INCOME", date: { gte: start, lte: end } }, select: { amount: true } }),
  ]);
  const monthIncome = incomeTxs.reduce((s, t) => s + t.amount, 0);
  const spentByCat: Record<string, number> = {};
  for (const t of txs) { if (t.categoryId) spentByCat[t.categoryId] = (spentByCat[t.categoryId]||0) + t.amount; }
  const rows = categories.map(c => {
    const b = budgets.find(x=>x.categoryId===c.id);
    const limit = b?.limit || 0;
    const spent = spentByCat[c.id] || 0;
    const pct = limit > 0 ? (spent/limit)*100 : 0;
    return { ...c, limit, spent, pct, remaining: limit-spent };
  }).filter(r => r.limit > 0 || r.spent > 0);
  const totalLimit = rows.reduce((s,r)=>s+r.limit,0);
  const totalSpent = rows.reduce((s,r)=>s+r.spent,0);
  const over = rows.filter(r=>r.limit>0 && r.spent>r.limit).length;

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Planejamento</p>
          <h1 className="page-title">Orçamento mensal</h1>
          <p className="page-sub">Defina limites por categoria e acompanhe o realizado.</p>
        </div>
        <form className="flex items-center gap-2"><input type="month" name="month" defaultValue={month} className="input w-auto" /><button className="btn-ghost" type="submit">Filtrar</button></form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Total orçado</div><div className="text-2xl font-bold mt-2 text-[var(--ink)] money">{brl(totalLimit)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Comprometimento da renda</div><div className="text-2xl font-bold mt-2 text-[#8aa30d] dark:text-[#D7F120] money">{monthIncome > 0 ? `${((totalLimit / monthIncome) * 100).toFixed(0)}%` : "—"}</div><div className="text-xs text-[var(--muted)] mt-1">{monthIncome > 0 ? `de ${brl(monthIncome)} (ref. 50/30/20)` : "Sem receitas no mês"}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Total gasto (categorias orçadas)</div><div className="text-2xl font-bold mt-2 text-rose-500 money">{brl(totalSpent)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Categorias estouradas</div><div className={`text-2xl font-bold mt-2 ${over>0?"text-amber-700":"text-emerald-500"}`}>{over}</div></div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><PiggyBank size={18}/></div>
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Definir orçamento</h2>
              <p className="text-xs text-[var(--muted)]">Por categoria e mês</p>
            </div>
          </div>
          <form action={upsertBudget} className="space-y-4">
            <input type="hidden" name="month" value={month} />
            <div><label className="label">Categoria</label><select name="categoryId" className="input">{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Limite (R$)</label><input name="limit" type="number" step="0.01" min="0" className="input" placeholder="0,00" /></div>
              <div><label className="label">% da renda (opc.)</label><input name="pctOfIncome" type="number" step="0.5" min="0" max="100" className="input" placeholder="ex.: 20" /></div>
            </div>
            <p className="text-[11px] text-[var(--muted)] -mt-2">Deixe o limite vazio para calcular automaticamente pela % da renda do mês ({brl(monthIncome)}).</p>
            <button className="btn-primary w-full justify-center" type="submit">Salvar orçamento</button>
          </form>
          <p className="text-xs text-[var(--muted)] mt-4">Dica: comece pelas categorias que mais pesam (moradia, alimentação, cartão).</p>
        </div>

        <div className="card p-5">
          <div className="mb-4">
            <h2 className="font-semibold text-[var(--ink)]">Acompanhamento</h2>
            <p className="text-sm text-[var(--muted)] mt-1">Quanto já foi gasto em cada categoria neste mês.</p>
          </div>
          <div className="space-y-4">
            {rows.map(r => {
              const pct = r.limit > 0 ? (r.spent / r.limit) * 100 : 0;
              const color = pct > 100 ? "bg-rose-500/100" : pct > 80 ? "bg-amber-500" : "bg-emerald-500/100";
              return (
                <div key={r.id} className="p-4 rounded-2xl border border-[var(--line)] bg-[var(--card2)]/50">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium text-[var(--ink)] flex items-center gap-2">
                        {r.name}
                        {r.limit>0 && pct<=100 && <span className="text-[11px] text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full inline-flex items-center gap-1"><CheckCircle2 size={12}/> no limite</span>}
                        {r.limit>0 && pct>100 && <span className="text-[11px] text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded-full inline-flex items-center gap-1"><AlertTriangle size={12}/> estourou</span>}
                      </div>
                      <div className="text-sm text-[var(--muted)] mt-1"><span className="money">{brl(r.spent)}</span> de <span className="money">{brl(r.limit)}</span></div>
                    </div>
                    <div className={`text-sm font-semibold ${r.remaining>=0?"text-emerald-500":"text-rose-500"}`}>{r.remaining>=0?"resta ":"passou "}<span className="money">{brl(Math.abs(r.remaining))}</span></div>
                  </div>
                  <div className="mt-3 h-2.5 bg-stone-200/70 rounded-full overflow-hidden"><div className={`h-full rounded-full ${color}`} style={{width:`${Math.min(pct,100)}%`}} /></div>
                  <div className="mt-1.5 text-xs text-[var(--muted)]">{pct.toFixed(0)}% do limite</div>
                </div>
              );
            })}
            {rows.length===0 && <div className="py-10 text-center text-[var(--muted)]">Nenhum orçamento definido para este mês.</div>}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
