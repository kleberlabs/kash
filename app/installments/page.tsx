import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { Layers, CheckCircle2, Trash2, Plus } from "lucide-react";

async function createInstallment(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const description = String(formData.get("description")||"Compra parcelada").trim();
  const total = Number(String(formData.get("total")||"0").replace(",", "."));
  const n = Math.max(2, Math.min(48, Number(formData.get("count")||"2")));
  const accountId = String(formData.get("accountId"));
  const categoryId = String(formData.get("categoryId")||"") || null;
  const firstDate = new Date(String(formData.get("date")||new Date().toISOString().slice(0,10)) + "T12:00:00");
  if (!total || total <= 0 || !accountId) return;
  const per = Math.round((total / n) * 100) / 100;
  const groupId = randomUUID();
  for (let i = 0; i < n; i++) {
    const d = new Date(firstDate); d.setMonth(d.getMonth() + i);
    await prisma.transaction.create({ data: {
      householdId: hh.id, accountId, categoryId, createdById: user.id, paidById: user.id,
      type: "EXPENSE", scope: "PERSONAL", amount: per, description: `${description} (${i+1}/${n})`,
      date: d, splitMode: "EQUAL", installmentGroupId: groupId, installmentIndex: i+1, installmentCount: n,
      notes: `Parcelado ${n}x • total ${brl(total)}`,
    }});
  }
  revalidatePath("/installments"); revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/projection");
}

async function settleEarly(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const groupId = String(formData.get("groupId"));
  const all = await prisma.transaction.findMany({ where: { householdId: hh.id, installmentGroupId: groupId }, orderBy: { installmentIndex: "asc" } });
  if (all.length === 0) return;
  const today = new Date(); today.setHours(0,0,0,0);
  const future = all.filter(t => t.installmentIndex && t.installmentIndex > Math.max(...all.map(x=>x.installmentIndex || 0)) || new Date(t.date) > today);
  const remaining = future.reduce((s,t)=>s+t.amount, 0);
  const first = all[0];
  const name = first.description.replace(/\s*\(\d+\/\d+\)\s*$/, "");
  if (future.length > 0) {
    await prisma.transaction.deleteMany({ where: { id: { in: future.map(t=>t.id) }, householdId: hh.id } });
    await prisma.transaction.create({ data: {
      householdId: hh.id, accountId: first.accountId, categoryId: first.categoryId,
      createdById: user.id, paidById: user.id, type: "EXPENSE", scope: "PERSONAL",
      amount: remaining, description: `${name} — quitação antecipada`, date: new Date(), splitMode: "EQUAL",
      notes: `Quitou ${future.length} parcela(s) restante(s) ${brl(remaining)}`,
    }});
  }
  revalidatePath("/installments"); revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/projection");
}

async function deleteGroup(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.transaction.deleteMany({ where: { householdId: hh.id, installmentGroupId: String(formData.get("groupId")) } });
  revalidatePath("/installments"); revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/projection");
}

export default async function InstallmentsPage() {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const [txs, accounts, categories] = await Promise.all([
    prisma.transaction.findMany({ where: { householdId: hh.id, installmentGroupId: { not: null } }, include: { account: true, category: true }, orderBy: { date: "asc" } }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true } }),
    prisma.category.findMany({ where: { householdId: hh.id } }),
  ]);
  const groups = new Map<string, typeof txs>();
  for (const t of txs) {
    const arr = groups.get(t.installmentGroupId!) || []; arr.push(t); groups.set(t.installmentGroupId!, arr);
  }
  const today = new Date(); today.setHours(0,0,0,0);
  const list = [...groups.entries()].map(([id, items]) => {
    const itemsSorted = [...items].sort((a,b)=>(a.installmentIndex||0)-(b.installmentIndex||0));
    const first = itemsSorted[0];
    const totalCount = Math.max(...itemsSorted.map(t=>t.installmentCount||itemsSorted.length));
    const future = itemsSorted.filter(t => new Date(t.date) > today);
    const paid = itemsSorted.filter(t => new Date(t.date) <= today);
    return {
      id, name: first.description.replace(/\s*\(\d+\/\d+\)\s*$/, ""), first,
      totalCount, per: first.amount, total: first.amount * totalCount,
      paidCount: paid.length, remaining: future.reduce((s,t)=>s+t.amount,0),
      nextDate: future[0]?.date || null,
      remainingCount: future.length,
    };
  }).sort((a,b)=>b.total-a.total);
  const totalRemaining = list.reduce((s,g)=>s+g.remaining,0);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div><p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Planejamento</p><h1 className="page-title">Compras parceladas</h1><p className="page-sub">Acompanhe parcelas, próximos vencimentos e quite antecipado.</p></div>
        <div className="kpi min-w-[220px]"><div className="text-sm text-[var(--muted)]">Restante a pagar</div><div className="text-2xl font-bold mt-1 text-rose-500 money">{brl(totalRemaining)}</div><div className="text-xs text-[var(--muted)] mt-1">{list.length} compra(s) parcelada(s)</div></div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit">
          <div className="flex items-center gap-2 mb-4"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><Plus size={18}/></div><h2 className="font-semibold text-[var(--ink)]">Nova compra parcelada</h2></div>
          <form action={createInstallment} className="space-y-3">
            <div><label className="label">Descrição</label><input name="description" className="input" placeholder="Ex.: Geladeira" required /></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="label">Valor total (R$)</label><input name="total" type="number" step="0.01" className="input" required /></div><div><label className="label">Parcelas</label><input name="count" type="number" min="2" max="48" defaultValue="10" className="input" required /></div></div>
            <div><label className="label">Conta / cartão</label><select name="accountId" className="input">{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="label">Categoria</label><select name="categoryId" className="input"><option value="">Sem categoria</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="label">Data da 1ª parcela</label><input name="date" type="date" defaultValue={new Date().toISOString().slice(0,10)} className="input" /></div>
            <button className="btn-primary w-full justify-center" type="submit">Gerar parcelas</button>
          </form>
          <p className="text-xs text-[var(--muted)] mt-3">Também funciona pela central de comando: <code>geladeira 2850 em 10x nubank cartão</code>.</p>
        </div>

        <div className="space-y-4">
          {list.map(g => {
            const pct = g.total > 0 ? Math.round(((g.total - g.remaining) / g.total) * 100) : 100;
            return <div key={g.id} className="card p-5">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><Layers size={20}/></div>
                  <div><div className="font-semibold text-[var(--ink)]">{g.name}</div><div className="text-xs text-[var(--muted)] mt-0.5">{g.first.account.name} • {g.first.category?.name || "Sem categoria"} • {brl(g.per)}/parcela • total {brl(g.total)}</div></div>
                </div>
                <div className="text-right"><div className="text-sm font-semibold text-rose-500 money">{brl(g.remaining)}</div><div className="text-xs text-[var(--muted)]">{g.remainingCount} de {g.totalCount} restantes</div></div>
              </div>
              <div className="mt-4 h-2.5 bg-[var(--card2)] rounded-full overflow-hidden"><div className="h-full rounded-full bg-[var(--accent-soft)]" style={{width:`${pct}%`}} /></div>
              <div className="mt-3 flex items-center justify-between gap-3 flex-wrap text-xs text-[var(--muted)]">
                <span>{g.paidCount}/{g.totalCount} pagas • {g.nextDate ? `próxima em ${new Date(g.nextDate).toLocaleDateString("pt-BR")}` : "todas pagas"}</span>
                <div className="flex items-center gap-2">
                  {g.remainingCount > 0 && <form action={settleEarly}><input type="hidden" name="groupId" value={g.id} /><button className="btn-ghost py-1.5 px-3 text-xs"><CheckCircle2 size={14}/> Quitar antecipado</button></form>}
                  <form action={deleteGroup}><input type="hidden" name="groupId" value={g.id} /><button className="px-2 py-1.5 rounded-lg text-xs text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"><Trash2 size={14}/> Excluir grupo</button></form>
                </div>
              </div>
            </div>;
          })}
          {list.length === 0 && <div className="card p-10 text-center text-[var(--muted)]">Nenhuma compra parcelada. Lance uma pelo formulário ou pela central de comando (<code>geladeira 2850 em 10x</code>).</div>}
        </div>
      </div>
    </AppShell>
  );
}
