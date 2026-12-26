import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { revalidatePath } from "next/cache";

async function createRecurring(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.recurringRule.create({ data: {
    householdId: hh.id,
    accountId: String(formData.get("accountId")),
    categoryId: String(formData.get("categoryId")||"") || null,
    type: String(formData.get("type")||"EXPENSE"),
    scope: String(formData.get("scope")||"SHARED"),
    amount: Number(String(formData.get("amount")||"0").replace(",",".")),
    description: String(formData.get("description")||"Recorrente"),
    dayOfMonth: Number(formData.get("dayOfMonth")||1),
  }});
  revalidatePath("/recurring");
}

export default async function RecurringPage() {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const [rules, accounts, categories] = await Promise.all([
    prisma.recurringRule.findMany({ where: { householdId: hh.id }, include: { account: true, category: true }, orderBy: { createdAt: "desc" } }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true } }),
    prisma.category.findMany({ where: { householdId: hh.id }, orderBy: { name: "asc" } }),
  ]);
  return (
    <AppShell userName={user.name}>
      <div className="mb-6"><h1 className="text-2xl font-bold">Recorrentes</h1><p className="text-stone-500 text-sm">Contas fixas (aluguel, internet, assinatura). Base para lembrete/lançamento.</p></div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Nova recorrência</h2>
          <form action={createRecurring} className="space-y-3">
            <div><label className="label">Descrição</label><input name="description" className="input" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Tipo</label><select name="type" className="input"><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option></select></div>
              <div><label className="label">Dia do mês</label><input name="dayOfMonth" type="number" min="1" max="31" defaultValue="1" className="input" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Valor</label><input name="amount" type="number" step="0.01" className="input" required /></div>
              <div><label className="label">Escopo</label><select name="scope" className="input"><option value="SHARED">Casa</option><option value="PERSONAL">Pessoal</option></select></div>
            </div>
            <div><label className="label">Conta</label><select name="accountId" className="input">{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="label">Categoria</label><select name="categoryId" className="input"><option value="">Sem</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar</button>
          </form>
        </div>
        <div className="card p-5 xl:col-span-2">
          <table className="table"><thead><tr><th>Dia</th><th>Descrição</th><th>Conta</th><th>Categoria</th><th className="text-right">Valor</th></tr></thead>
            <tbody>{rules.map(r=>(<tr key={r.id}><td>{r.dayOfMonth}</td><td>{r.description}</td><td>{r.account.name}</td><td>{r.category?.name||"—"}</td><td className="text-right font-medium">{brl(r.amount)}</td></tr>))}
            {rules.length===0 && <tr><td colSpan={5} className="py-8 text-center text-stone-400">Nenhuma recorrência cadastrada.</td></tr>}</tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
