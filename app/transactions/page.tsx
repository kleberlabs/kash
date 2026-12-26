import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { calcSplits } from "@/lib/couple";

async function saveTransaction(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const id = String(formData.get("id") || "");
  const type = String(formData.get("type") || "EXPENSE");
  const amount = Math.abs(Number(String(formData.get("amount") || "0").replace(",",".")));
  const date = new Date(String(formData.get("date")));
  const description = String(formData.get("description") || "").trim() || "Sem descrição";
  const accountId = String(formData.get("accountId"));
  const transferToId = String(formData.get("transferToId") || "") || null;
  const categoryId = String(formData.get("categoryId") || "") || null;
  const scope = String(formData.get("scope") || "SHARED");
  const paidById = String(formData.get("paidById") || "") || user.id;
  const splitMode = String(formData.get("splitMode") || "EQUAL");
  const notes = String(formData.get("notes") || "") || null;
  const members = await prisma.householdMember.findMany({ where: { householdId: hh.id } });

  const data: any = {
    householdId: hh.id, accountId, transferToId: type === "TRANSFER" ? transferToId : null,
    categoryId: type === "TRANSFER" ? null : categoryId, createdById: user.id, paidById,
    type, scope: type === "TRANSFER" ? "SHARED" : scope, amount, description, date, splitMode, notes,
  };

  let txId = id;
  if (id) {
    const existing = await prisma.transaction.findFirst({ where: { id, householdId: hh.id } });
    if (!existing) return;
    await prisma.transaction.update({ where: { id }, data });
    await prisma.transactionSplit.deleteMany({ where: { transactionId: id } });
  } else {
    const tx = await prisma.transaction.create({ data });
    txId = tx.id;
  }
  if (type === "EXPENSE" && scope === "SHARED") {
    const splits = calcSplits({ mode: splitMode, amount, paidById, memberIds: members.map(m=>m.userId) });
    await prisma.transactionSplit.createMany({ data: splits.map(s => ({ transactionId: txId, userId: s.userId, amount: s.amount, percent: (s as any).percent ?? null })) });
  }
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/couple"); revalidatePath("/budgets");
}

async function deleteTransaction(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const id = String(formData.get("id"));
  await prisma.transaction.deleteMany({ where: { id, householdId: hh.id } });
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/couple"); revalidatePath("/budgets");
}

async function toggleReconciled(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id")); const val = String(formData.get("value")) === "true";
  await prisma.transaction.updateMany({ where: { id, householdId: hh.id }, data: { isReconciled: !val } });
  revalidatePath("/transactions");
}

export default async function TransactionsPage({ searchParams }: { searchParams: { month?: string; q?: string; type?: string; scope?: string; edit?: string } }) {
  const user = await requireUser();
  const household = await getHouseholdForUser(user.id);
  if (!household) return <div className="p-8">Rode o seed.</div>;
  const month = searchParams.month || monthKey(new Date());
  const q = (searchParams.q || "").toLowerCase();
  const typeFilter = searchParams.type || "";
  const scopeFilter = searchParams.scope || "";
  const editId = searchParams.edit || "";
  const [y,m] = month.split("-").map(Number);
  const start = new Date(y, m-1, 1); const end = new Date(y, m, 0, 23,59,59);
  const [transactions, accounts, categories, members] = await Promise.all([
    prisma.transaction.findMany({ where: { householdId: household.id, date: { gte: start, lte: end } }, include: { category: true, account: true, paidBy: true, transferTo: true }, orderBy: [{date:"desc"},{createdAt:"desc"}] }),
    prisma.account.findMany({ where: { householdId: household.id, isActive: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ where: { householdId: household.id }, orderBy: { name: "asc" } }),
    prisma.householdMember.findMany({ where: { householdId: household.id }, include: { user: true } }),
  ]);
  const filtered = transactions.filter(t => {
    if (typeFilter && t.type !== typeFilter) return false;
    if (scopeFilter && t.scope !== scopeFilter) return false;
    if (q && !`${t.description} ${t.category?.name||""} ${t.account.name}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const editing = editId ? transactions.find(t => t.id === editId) : null;
  const totalIncome = filtered.filter(t=>t.type==="INCOME").reduce((s,t)=>s+t.amount,0);
  const totalExpense = filtered.filter(t=>t.type==="EXPENSE").reduce((s,t)=>s+t.amount,0);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div><h1 className="text-2xl font-bold">Transações</h1><p className="text-stone-500 text-sm">Lançamentos do mês. Registre pessoal ou da casa.</p></div>
        <form className="flex items-center gap-2 flex-wrap">
          <input type="month" name="month" defaultValue={month} className="input w-auto" />
          <input name="q" defaultValue={searchParams.q||""} placeholder="Buscar..." className="input w-40" />
          <select name="type" defaultValue={typeFilter} className="input w-auto"><option value="">Todos tipos</option><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option><option value="TRANSFER">Transferência</option></select>
          <select name="scope" defaultValue={scopeFilter} className="input w-auto"><option value="">Todos escopos</option><option value="SHARED">Casa</option><option value="PERSONAL">Pessoal</option></select>
          <button className="btn-ghost" type="submit">Filtrar</button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="card p-4"><div className="text-xs text-stone-500">Receitas (filtro)</div><div className="text-xl font-bold text-emerald-700">{brl(totalIncome)}</div></div>
        <div className="card p-4"><div className="text-xs text-stone-500">Despesas (filtro)</div><div className="text-xl font-bold text-rose-700">{brl(totalExpense)}</div></div>
        <div className="card p-4"><div className="text-xs text-stone-500">Resultado (filtro)</div><div className={`text-xl font-bold ${totalIncome-totalExpense>=0?"text-emerald-700":"text-rose-700"}`}>{brl(totalIncome-totalExpense)}</div></div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">{editing ? "Editar transação" : "Nova transação"}</h2>
            {editing && <a href={`/transactions?month=${month}`} className="text-xs text-stone-500 hover:underline">Cancelar edição</a>}
          </div>
          <form action={saveTransaction} className="space-y-3">
            <input type="hidden" name="id" value={editing?.id || ""} />
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Tipo</label>
                <select name="type" className="input" defaultValue={editing?.type || "EXPENSE"}>
                  <option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option><option value="TRANSFER">Transferência</option>
                </select></div>
              <div><label className="label">Data</label><input name="date" type="date" defaultValue={editing ? new Date(editing.date).toISOString().slice(0,10) : new Date().toISOString().slice(0,10)} className="input" required /></div>
            </div>
            <div><label className="label">Descrição</label><input name="description" className="input" placeholder="Ex.: Mercado, aluguel, salário" defaultValue={editing?.description||""} required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Valor (R$)</label><input name="amount" type="number" step="0.01" min="0.01" className="input" defaultValue={editing?.amount ?? ""} required /></div>
              <div><label className="label">Escopo</label>
                <select name="scope" className="input" defaultValue={editing?.scope || "SHARED"}><option value="SHARED">Casa (compartilhado)</option><option value="PERSONAL">Pessoal</option></select></div>
            </div>
            <div><label className="label">Conta</label><select name="accountId" className="input" defaultValue={editing?.accountId} required>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="label">Categoria</label><select name="categoryId" className="input" defaultValue={editing?.categoryId||""}><option value="">Sem categoria</option>{categories.map(c=><option key={c.id} value={c.id}>{c.type === "INCOME" ? "↑" : "↓"} {c.name}</option>)}</select></div>
            <div><label className="label">Conta destino (só transferência)</label><select name="transferToId" className="input" defaultValue={editing?.transferToId||""}><option value="">—</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Quem pagou</label><select name="paidById" className="input" defaultValue={editing?.paidById||user.id}>{members.map(m=><option key={m.userId} value={m.userId}>{m.user.name}</option>)}</select></div>
              <div><label className="label">Rateio (casa)</label>
                <select name="splitMode" className="input" defaultValue={editing?.splitMode || "EQUAL"}>
                  <option value="EQUAL">50/50</option>
                  <option value="FULL_PAYER">100% quem pagou</option>
                  <option value="FULL_OTHER">100% outra pessoa</option>
                </select></div>
            </div>
            <div><label className="label">Observação (opcional)</label><input name="notes" className="input" defaultValue={(editing as any)?.notes || ""} placeholder="Ex.: parcela 1/3, reembolso..." /></div>
            <button className="btn-primary w-full justify-center" type="submit">{editing ? "Salvar alterações" : "Salvar transação"}</button>
          </form>
          <p className="text-xs text-stone-400 mt-3">Dica: use “Transferência” para mover saldo entre contas sem contar como despesa.</p>
        </div>

        <div className="card p-5 xl:col-span-2 overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Lançamentos ({filtered.length})</h2>
            <div className="text-xs text-stone-400">Clique em Editar para alterar • ✓ para conciliar</div>
          </div>
          <table className="table">
            <thead><tr><th>Data</th><th>Descrição</th><th>Conta</th><th>Categoria</th><th>Quem</th><th>Escopo</th><th className="text-right">Valor</th><th></th></tr></thead>
            <tbody>
              {filtered.map(t => (
                <tr key={t.id} className={editing?.id===t.id?"bg-brand-50/40":""}>
                  <td className="whitespace-nowrap">{new Date(t.date).toLocaleDateString("pt-BR")}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <form action={toggleReconciled}>
                        <input type="hidden" name="id" value={t.id} /><input type="hidden" name="value" value={String(t.isReconciled)} />
                        <button title={t.isReconciled?"Conciliado (clique para desfazer)":"Marcar como conferido"} className={`w-5 h-5 rounded border text-[10px] ${t.isReconciled?"bg-emerald-100 border-emerald-300 text-emerald-700":"border-stone-300 text-transparent hover:text-stone-300"}`}>✓</button>
                      </form>
                      <div>
                        <div>{t.description}</div>
                        {t.type === "TRANSFER" && <div className="text-xs text-stone-400">→ {t.transferTo?.name}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="text-stone-500">{t.account.name}</td>
                  <td>{t.category?.name || (t.type==="TRANSFER"?"Transferência":"—")}</td>
                  <td>{t.paidBy?.name || "—"}</td>
                  <td><span className="text-xs px-2 py-1 rounded-full bg-stone-100">{t.scope === "SHARED" ? "Casa" : "Pessoal"}</span></td>
                  <td className={`text-right font-medium whitespace-nowrap ${t.type === "INCOME" ? "text-emerald-700" : t.type === "EXPENSE" ? "text-rose-700" : "text-stone-700"}`}>{t.type === "EXPENSE" ? "-" : ""}{brl(t.amount)}</td>
                  <td className="text-right whitespace-nowrap">
                    <a href={`/transactions?month=${month}&edit=${t.id}`} className="text-xs text-brand-700 hover:underline mr-2">Editar</a>
                    <form action={deleteTransaction} className="inline"><input type="hidden" name="id" value={t.id} /><button className="text-xs text-stone-400 hover:text-rose-600">Excluir</button></form>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-stone-400">Nenhuma transação no mês.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
