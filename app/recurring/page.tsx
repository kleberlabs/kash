import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { calcSplits } from "@/lib/couple";

async function createRecurring(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.recurringRule.create({ data: {
    householdId: hh.id,
    accountId: String(formData.get("accountId")),
    categoryId: String(formData.get("categoryId")||"") || null,
    type: String(formData.get("type")||"EXPENSE"),
    scope: String(formData.get("scope")||"SHARED"),
    amount: Number(String(formData.get("amount")||"0").replace(",", ".")),
    description: String(formData.get("description")||"Recorrente"),
    dayOfMonth: Math.min(28, Math.max(1, Number(formData.get("dayOfMonth")||1))),
  }});
  revalidatePath("/recurring");
}

async function deleteRecurring(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id"));
  await prisma.recurringRule.deleteMany({ where: { id, householdId: hh.id } });
  revalidatePath("/recurring");
}

async function toggleRecurring(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id")); const active = String(formData.get("active")) === "true";
  await prisma.recurringRule.updateMany({ where: { id, householdId: hh.id }, data: { active: !active } });
  revalidatePath("/recurring");
}

async function generateMonth(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const month = String(formData.get("month") || monthKey(new Date()));
  const [y, m] = month.split("-").map(Number);
  const start = new Date(y, m-1, 1); const end = new Date(y, m, 0, 23,59,59);
  const rules = await prisma.recurringRule.findMany({ where: { householdId: hh.id, active: true } });
  const members = await prisma.householdMember.findMany({ where: { householdId: hh.id } });
  for (const r of rules) {
    const existing = await prisma.transaction.findFirst({ where: { householdId: hh.id, recurringRuleId: r.id, date: { gte: start, lte: end } } });
    if (existing) continue;
    const date = new Date(y, m-1, Math.min(r.dayOfMonth, 28), 12, 0, 0);
    const tx = await prisma.transaction.create({ data: {
      householdId: hh.id, accountId: r.accountId, categoryId: r.categoryId, createdById: user.id, paidById: user.id,
      type: r.type, scope: r.scope, amount: r.amount, description: r.description, date, splitMode: "EQUAL", recurringRuleId: r.id,
    }});
    if (r.type === "EXPENSE" && r.scope === "SHARED") {
      const splits = calcSplits({ mode: "EQUAL", amount: r.amount, paidById: user.id, memberIds: members.map(x=>x.userId) });
      await prisma.transactionSplit.createMany({ data: splits.map(s => ({ transactionId: tx.id, userId: s.userId, amount: s.amount, percent: (s as any).percent ?? null })) });
    }
  }
  revalidatePath("/recurring"); revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/couple");
}

export default async function RecurringPage({ searchParams }: { searchParams: { month?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const month = searchParams.month || monthKey(new Date());
  const [rules, accounts, categories] = await Promise.all([
    prisma.recurringRule.findMany({ where: { householdId: hh.id }, include: { account: true, category: true }, orderBy: [{ active: "desc" }, { dayOfMonth: "asc" }] }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true } }),
    prisma.category.findMany({ where: { householdId: hh.id }, orderBy: { name: "asc" } }),
  ]);
  const totalMonthly = rules.filter(r=>r.active && r.type==="EXPENSE").reduce((s,r)=>s+r.amount,0);
  const incomeMonthly = rules.filter(r=>r.active && r.type==="INCOME").reduce((s,r)=>s+r.amount,0);
  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div><h1 className="text-2xl font-bold">Recorrentes</h1><p className="text-stone-500 text-sm">Contas fixas. Gere os lançamentos do mês sem duplicar.</p></div>
        <form action={generateMonth} className="flex items-center gap-2">
          <input type="month" name="month" defaultValue={month} className="input w-auto" />
          <button className="btn-primary" type="submit">Gerar lançamentos do mês</button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="card p-4"><div className="text-xs text-stone-500">Receitas fixas / mês</div><div className="text-xl font-bold text-emerald-700">{brl(incomeMonthly)}</div></div>
        <div className="card p-4"><div className="text-xs text-stone-500">Despesas fixas / mês</div><div className="text-xl font-bold text-rose-700">{brl(totalMonthly)}</div></div>
        <div className="card p-4"><div className="text-xs text-stone-500">Saldo fixo previsto</div><div className={`text-xl font-bold ${incomeMonthly-totalMonthly>=0?"text-emerald-700":"text-rose-700"}`}>{brl(incomeMonthly-totalMonthly)}</div></div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Nova recorrência</h2>
          <form action={createRecurring} className="space-y-3">
            <div><label className="label">Descrição</label><input name="description" className="input" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Tipo</label><select name="type" className="input"><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option></select></div>
              <div><label className="label">Dia do mês</label><input name="dayOfMonth" type="number" min="1" max="28" defaultValue="1" className="input" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Valor</label><input name="amount" type="number" step="0.01" className="input" required /></div>
              <div><label className="label">Escopo</label><select name="scope" className="input"><option value="SHARED">Casa</option><option value="PERSONAL">Pessoal</option></select></div>
            </div>
            <div><label className="label">Conta</label><select name="accountId" className="input">{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="label">Categoria</label><select name="categoryId" className="input"><option value="">Sem</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar recorrência</button>
          </form>
          <p className="text-xs text-stone-400 mt-3">“Gerar lançamentos do mês” cria as transações deste mês (pula as que já foram geradas por esta regra).</p>
        </div>
        <div className="card p-5 xl:col-span-2 overflow-auto">
          <table className="table"><thead><tr><th>Dia</th><th>Descrição</th><th>Conta</th><th>Categoria</th><th>Escopo</th><th className="text-right">Valor</th><th></th></tr></thead>
            <tbody>{rules.map(r=>(
              <tr key={r.id} className={!r.active?"opacity-50":""}>
                <td>{r.dayOfMonth}</td>
                <td>{r.description} {!r.active && <span className="text-xs text-stone-400">(pausada)</span>}</td>
                <td>{r.account.name}</td>
                <td>{r.category?.name||"—"}</td>
                <td>{r.scope==="SHARED"?"Casa":"Pessoal"}</td>
                <td className={`text-right font-medium ${r.type==="INCOME"?"text-emerald-700":"text-rose-700"}`}>{r.type==="INCOME"?"+":"-"}{brl(r.amount)}</td>
                <td className="text-right whitespace-nowrap">
                  <form action={toggleRecurring} className="inline mr-2"><input type="hidden" name="id" value={r.id}/><input type="hidden" name="active" value={String(r.active)}/><button className="text-xs text-stone-500 hover:underline">{r.active?"Pausar":"Ativar"}</button></form>
                  <form action={deleteRecurring} className="inline"><input type="hidden" name="id" value={r.id}/><button className="text-xs text-stone-400 hover:text-rose-600">Excluir</button></form>
                </td>
              </tr>
            ))}
            {rules.length===0 && <tr><td colSpan={7} className="py-8 text-center text-stone-400">Nenhuma recorrência cadastrada.</td></tr>}</tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
