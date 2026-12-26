import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { calcSplits } from "@/lib/couple";

async function createTransaction(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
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
  const members = await prisma.householdMember.findMany({ where: { householdId: hh.id } });
  const tx = await prisma.transaction.create({ data: {
    householdId: hh.id, accountId, transferToId: type === "TRANSFER" ? transferToId : null,
    categoryId: type === "TRANSFER" ? null : categoryId, createdById: user.id, paidById,
    type, scope: type === "TRANSFER" ? "SHARED" : scope, amount, description, date, splitMode,
  }});
  if (type === "EXPENSE" && scope === "SHARED") {
    const splits = calcSplits({ mode: splitMode, amount, paidById, memberIds: members.map(m=>m.userId) });
    await prisma.transactionSplit.createMany({ data: splits.map(s => ({ transactionId: tx.id, userId: s.userId, amount: s.amount, percent: (s as any).percent ?? null })) });
  }
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/couple");
}

async function deleteTransaction(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const id = String(formData.get("id"));
  await prisma.transaction.deleteMany({ where: { id, householdId: hh.id } });
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/couple");
}

export default async function TransactionsPage({ searchParams }: { searchParams: { month?: string } }) {
  const user = await requireUser();
  const household = await getHouseholdForUser(user.id);
  if (!household) return <div className="p-8">Rode o seed.</div>;
  const month = searchParams.month || monthKey(new Date());
  const [y,m] = month.split("-").map(Number);
  const start = new Date(y, m-1, 1); const end = new Date(y, m, 0, 23,59,59);
  const [transactions, accounts, categories, members] = await Promise.all([
    prisma.transaction.findMany({ where: { householdId: household.id, date: { gte: start, lte: end } }, include: { category: true, account: true, paidBy: true, transferTo: true }, orderBy: [{date:"desc"},{createdAt:"desc"}] }),
    prisma.account.findMany({ where: { householdId: household.id, isActive: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ where: { householdId: household.id }, orderBy: { name: "asc" } }),
    prisma.householdMember.findMany({ where: { householdId: household.id }, include: { user: true } }),
  ]);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6">
        <div><h1 className="text-2xl font-bold">Transações</h1><p className="text-stone-500 text-sm">Lançamentos do mês. Registre pessoal ou da casa.</p></div>
        <form className="flex items-center gap-2"><input type="month" name="month" defaultValue={month} className="input w-auto" /><button className="btn-ghost" type="submit">Filtrar</button></form>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Nova transação</h2>
          <form action={createTransaction} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Tipo</label>
                <select name="type" className="input" defaultValue="EXPENSE">
                  <option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option><option value="TRANSFER">Transferência</option>
                </select></div>
              <div><label className="label">Data</label><input name="date" type="date" defaultValue={new Date().toISOString().slice(0,10)} className="input" required /></div>
            </div>
            <div><label className="label">Descrição</label><input name="description" className="input" placeholder="Ex.: Mercado, aluguel, salário" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Valor (R$)</label><input name="amount" type="number" step="0.01" min="0.01" className="input" required /></div>
              <div><label className="label">Escopo</label>
                <select name="scope" className="input" defaultValue="SHARED"><option value="SHARED">Casa (compartilhado)</option><option value="PERSONAL">Pessoal</option></select></div>
            </div>
            <div><label className="label">Conta</label><select name="accountId" className="input" required>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="label">Categoria</label><select name="categoryId" className="input"><option value="">Sem categoria</option>{categories.map(c=><option key={c.id} value={c.id}>{c.type === "INCOME" ? "↑" : "↓"} {c.name}</option>)}</select></div>
            <div><label className="label">Conta destino (só transferência)</label><select name="transferToId" className="input"><option value="">—</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Quem pagou</label><select name="paidById" className="input">{members.map(m=><option key={m.userId} value={m.userId}>{m.user.name}</option>)}</select></div>
              <div><label className="label">Rateio (casa)</label>
                <select name="splitMode" className="input" defaultValue="EQUAL">
                  <option value="EQUAL">50/50</option>
                  <option value="FULL_PAYER">100% quem pagou</option>
                  <option value="FULL_OTHER">100% outra pessoa</option>
                </select></div>
            </div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar transação</button>
          </form>
          <p className="text-xs text-stone-400 mt-3">Dica: use “Transferência” para mover saldo entre contas sem contar como despesa.</p>
        </div>

        <div className="card p-5 xl:col-span-2 overflow-auto">
          <h2 className="font-semibold mb-4">Lançamentos</h2>
          <table className="table">
            <thead><tr><th>Data</th><th>Descrição</th><th>Conta</th><th>Categoria</th><th>Quem pagou</th><th>Escopo</th><th className="text-right">Valor</th><th></th></tr></thead>
            <tbody>
              {transactions.map(t => (
                <tr key={t.id}>
                  <td>{new Date(t.date).toLocaleDateString("pt-BR")}</td>
                  <td>
                    <div>{t.description}</div>
                    {t.type === "TRANSFER" && <div className="text-xs text-stone-400">→ {t.transferTo?.name}</div>}
                  </td>
                  <td>{t.account.name}</td>
                  <td>{t.category?.name || (t.type==="TRANSFER"?"Transferência":"—")}</td>
                  <td>{t.paidBy?.name || "—"}</td>
                  <td><span className="text-xs px-2 py-1 rounded-full bg-stone-100">{t.scope === "SHARED" ? "Casa" : "Pessoal"}</span></td>
                  <td className={`text-right font-medium ${t.type === "INCOME" ? "text-emerald-700" : t.type === "EXPENSE" ? "text-rose-700" : "text-stone-700"}`}>{t.type === "EXPENSE" ? "-" : ""}{brl(t.amount)}</td>
                  <td className="text-right">
                    <form action={deleteTransaction}><input type="hidden" name="id" value={t.id} /><button className="text-xs text-stone-400 hover:text-rose-600">Excluir</button></form>
                  </td>
                </tr>
              ))}
              {transactions.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-stone-400">Nenhuma transação no mês.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
