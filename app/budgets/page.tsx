import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey } from "@/lib/format";
import { revalidatePath } from "next/cache";

async function upsertBudget(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const month = String(formData.get("month"));
  const categoryId = String(formData.get("categoryId"));
  const limit = Number(String(formData.get("limit")||"0").replace(",","."));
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
  const [categories, budgets, txs] = await Promise.all([
    prisma.category.findMany({ where: { householdId: hh.id, type: "EXPENSE" }, orderBy: { name: "asc" } }),
    prisma.budget.findMany({ where: { householdId: hh.id, month }, include: { category: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id, type: "EXPENSE", date: { gte: start, lte: end } } }),
  ]);
  const spentByCat: Record<string, number> = {};
  for (const t of txs) { if (t.categoryId) spentByCat[t.categoryId] = (spentByCat[t.categoryId]||0) + t.amount; }
  const rows = categories.map(c => {
    const b = budgets.find(x=>x.categoryId===c.id);
    const limit = b?.limit || 0;
    const spent = spentByCat[c.id] || 0;
    const pct = limit > 0 ? Math.min((spent/limit)*100, 999) : 0;
    return { ...c, limit, spent, pct, remaining: limit-spent };
  }).filter(r => r.limit > 0 || r.spent > 0);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6">
        <div><h1 className="text-2xl font-bold">Orçamento mensal</h1><p className="text-stone-500 text-sm">Defina limites por categoria e acompanhe o realizado.</p></div>
        <form className="flex items-center gap-2"><input type="month" name="month" defaultValue={month} className="input w-auto" /><button className="btn-ghost" type="submit">Filtrar</button></form>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Definir/atualizar orçamento</h2>
          <form action={upsertBudget} className="space-y-3">
            <input type="hidden" name="month" value={month} />
            <div><label className="label">Categoria</label><select name="categoryId" className="input">{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="label">Limite (R$)</label><input name="limit" type="number" step="0.01" min="0" className="input" required /></div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar orçamento</button>
          </form>
        </div>
        <div className="card p-5 xl:col-span-2">
          <table className="table">
            <thead><tr><th>Categoria</th><th className="text-right">Limite</th><th className="text-right">Gasto</th><th className="text-right">Saldo</th><th>Progresso</th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td>{r.name}</td><td className="text-right money">{brl(r.limit)}</td><td className="text-right money">{brl(r.spent)}</td>
                  <td className={`text-right font-medium money ${r.remaining>=0?"text-emerald-700":"text-rose-700"}`}>{brl(r.remaining)}</td>
                  <td className="w-40"><div className="h-2 bg-stone-100 rounded-full overflow-hidden"><div className={`h-full rounded-full ${r.pct>100?"bg-rose-500":r.pct>80?"bg-amber-500":"bg-emerald-500"}`} style={{width:`${Math.min(r.pct,100)}%`}} /></div><div className="text-xs text-stone-400 mt-1">{r.pct.toFixed(0)}%</div></td>
                </tr>
              ))}
              {rows.length===0 && <tr><td colSpan={5} className="py-8 text-center text-stone-400">Nenhum orçamento definido para este mês.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
