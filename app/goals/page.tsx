import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { Target, Plus, Trash2, TrendingUp } from "lucide-react";

async function createGoal(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.goal.create({ data: {
    householdId: hh.id,
    name: String(formData.get("name")||"Meta"),
    targetAmount: Number(String(formData.get("targetAmount")||"0").replace(",",".") ),
    currentAmount: Number(String(formData.get("currentAmount")||"0").replace(",",".") ),
    deadline: formData.get("deadline") ? new Date(String(formData.get("deadline"))) : null,
  }});
  revalidatePath("/goals"); revalidatePath("/dashboard");
}

async function addToGoal(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id"));
  const add = Number(String(formData.get("add")||"0").replace(",","."));
  const goal = await prisma.goal.findFirst({ where: { id, householdId: hh.id } });
  if (!goal || !add) return;
  await prisma.goal.update({ where: { id }, data: { currentAmount: goal.currentAmount + add } });
  revalidatePath("/goals"); revalidatePath("/dashboard");
}

async function deleteGoal(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id"));
  await prisma.goal.deleteMany({ where: { id, householdId: hh.id } });
  revalidatePath("/goals");
}

export default async function GoalsPage() {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const goals = await prisma.goal.findMany({ where: { householdId: hh.id }, orderBy: { createdAt: "desc" } });
  const totalTarget = goals.reduce((s,g)=>s+g.targetAmount,0);
  const totalSaved = goals.reduce((s,g)=>s+g.currentAmount,0);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Planejamento</p>
          <h1 className="page-title">Metas</h1>
          <p className="page-sub">Reserve dinheiro para o que importa — com progresso claro.</p>
        </div>
        <div className="kpi min-w-[240px]">
          <div className="text-sm text-[var(--muted)]">Total guardado</div>
          <div className="text-2xl font-bold mt-1 text-[#8aa30d] dark:text-[#D7F120] money">{brl(totalSaved)}</div>
          <div className="text-xs text-[var(--muted)] mt-1">de <span className="money">{brl(totalTarget)}</span> em metas</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><Plus size={18}/></div>
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Nova meta</h2>
              <p className="text-xs text-[var(--muted)]">Defina um alvo e acompanhe</p>
            </div>
          </div>
          <form action={createGoal} className="space-y-4">
            <div><label className="label">Nome</label><input name="name" className="input" placeholder="Ex.: Reserva de emergência" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Valor alvo (R$)</label><input name="targetAmount" type="number" step="0.01" min="0" className="input" required /></div>
              <div><label className="label">Já guardado (R$)</label><input name="currentAmount" type="number" step="0.01" min="0" className="input" defaultValue="0" /></div>
            </div>
            <div><label className="label">Prazo (opcional)</label><input name="deadline" type="date" className="input" /></div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar meta</button>
          </form>
        </div>

        <div className="space-y-4">
          {goals.map(g => {
            const pct = g.targetAmount > 0 ? Math.min((g.currentAmount / g.targetAmount) * 100, 100) : 0;
            const remaining = Math.max(g.targetAmount - g.currentAmount, 0);
            const done = g.targetAmount > 0 && g.currentAmount >= g.targetAmount;
            return (
              <div key={g.id} className="card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${done?"bg-emerald-500/10 text-emerald-600":"bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120]"}`}>
                      {done ? <TrendingUp size={20}/> : <Target size={20}/>}
                    </div>
                    <div>
                      <div className="font-semibold text-[var(--ink)] flex items-center gap-2">
                        {g.name}
                        {done && <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-100">concluída</span>}
                      </div>
                      <div className="text-sm text-[var(--muted)] mt-1">
                        <span className="money">{brl(g.currentAmount)}</span> de <span className="money">{brl(g.targetAmount)}</span>
                        {g.deadline ? ` • prazo ${new Date(g.deadline).toLocaleDateString("pt-BR")}` : ""}
                      </div>
                    </div>
                  </div>
                  <form action={deleteGoal}><input type="hidden" name="id" value={g.id} /><button className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-rose-600"><Trash2 size={14}/>Excluir</button></form>
                </div>
                <div className="mt-4 h-3 bg-[var(--card2)] rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${done?"bg-emerald-500/100":"bg-[var(--accent-soft)]0"}`} style={{width:`${pct}%`}} />
                </div>
                <div className="flex items-center justify-between mt-3 gap-3 flex-wrap">
                  <span className="text-sm text-[var(--muted)]">{pct.toFixed(0)}% • {done ? "meta atingida" : <>faltam <span className="money">{brl(remaining)}</span></>}</span>
                  {!done && (
                    <form action={addToGoal} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={g.id} />
                      <input name="add" type="number" step="0.01" min="0.01" placeholder="+ valor" className="input w-28 py-2" />
                      <button className="btn-ghost py-2 px-3" type="submit">Adicionar</button>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
          {goals.length === 0 && <div className="card p-10 text-center text-[var(--muted)]">Nenhuma meta cadastrada ainda.</div>}
        </div>
      </div>
    </AppShell>
  );
}
