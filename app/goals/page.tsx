import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { revalidatePath } from "next/cache";

async function createGoal(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.goal.create({ data: {
    householdId: hh.id,
    name: String(formData.get("name")||"Meta"),
    targetAmount: Number(String(formData.get("targetAmount")||"0").replace(",",".")),
    currentAmount: Number(String(formData.get("currentAmount")||"0").replace(",",".")),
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
  if (!goal) return;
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
  return (
    <AppShell userName={user.name}>
      <div className="mb-6"><p className="text-sm font-medium text-brand-700 mb-1">Planejamento</p><h1 className="page-title">Metas</h1><p className="page-sub">Reserva, viagem, quitar dívida — acompanhe o progresso.</p></div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Nova meta</h2>
          <form action={createGoal} className="space-y-3">
            <div><label className="label">Nome</label><input name="name" className="input" placeholder="Ex.: Reserva de emergência" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Valor alvo (R$)</label><input name="targetAmount" type="number" step="0.01" min="0" className="input" required /></div>
              <div><label className="label">Já guardado (R$)</label><input name="currentAmount" type="number" step="0.01" min="0" className="input" defaultValue="0" /></div>
            </div>
            <div><label className="label">Prazo (opcional)</label><input name="deadline" type="date" className="input" /></div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar meta</button>
          </form>
        </div>
        <div className="xl:col-span-2 space-y-4">
          {goals.map(g => {
            const pct = g.targetAmount > 0 ? Math.min((g.currentAmount / g.targetAmount) * 100, 100) : 0;
            const remaining = Math.max(g.targetAmount - g.currentAmount, 0);
            return (
              <div key={g.id} className="card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold">{g.name}</div>
                    <div className="text-sm text-stone-500 mt-1"><span className="money">{brl(g.currentAmount)}</span> de <span className="money">{brl(g.targetAmount)}</span> {g.deadline ? `• prazo ${new Date(g.deadline).toLocaleDateString("pt-BR")}` : ""}</div>
                  </div>
                  <form action={deleteGoal}><input type="hidden" name="id" value={g.id} /><button className="text-xs text-stone-400 hover:text-rose-600">Excluir</button></form>
                </div>
                <div className="mt-3 h-3 bg-stone-100 rounded-full overflow-hidden"><div className="h-full bg-brand-500 rounded-full" style={{width:`${pct}%`}} /></div>
                <div className="flex items-center justify-between mt-2 text-sm">
                  <span className="text-stone-500">{pct.toFixed(0)}% • faltam <span className="money">{brl(remaining)}</span></span>
                  <form action={addToGoal} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={g.id} />
                    <input name="add" type="number" step="0.01" placeholder="+ valor" className="input w-28 py-1" />
                    <button className="btn-ghost py-1 px-3" type="submit">Adicionar</button>
                  </form>
                </div>
              </div>
            );
          })}
          {goals.length === 0 && <div className="card p-8 text-center text-stone-400">Nenhuma meta cadastrada.</div>}
        </div>
      </div>
    </AppShell>
  );
}
