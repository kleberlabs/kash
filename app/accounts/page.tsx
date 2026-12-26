import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { revalidatePath } from "next/cache";

async function createAccount(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.account.create({ data: {
    householdId: hh.id,
    name: String(formData.get("name")||"Conta"),
    type: String(formData.get("type")||"CHECKING"),
    initialBalance: Number(String(formData.get("initialBalance")||"0").replace(",",".")),
    color: String(formData.get("color")||"#1f9d6a"),
  }});
  revalidatePath("/accounts"); revalidatePath("/dashboard");
}

export default async function AccountsPage() {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const accounts = await prisma.account.findMany({ where: { householdId: hh.id }, orderBy: { createdAt: "asc" } });
  const txs = await prisma.transaction.findMany({ where: { householdId: hh.id } });
  const balances = accounts.map(a => {
    let bal = a.initialBalance;
    for (const t of txs) {
      if (t.accountId === a.id) { if (t.type==="INCOME") bal+=t.amount; if (t.type==="EXPENSE") bal-=t.amount; if (t.type==="TRANSFER") bal-=t.amount; }
      if (t.transferToId === a.id && t.type==="TRANSFER") bal+=t.amount;
    }
    return { ...a, balance: bal };
  });
  return (
    <AppShell userName={user.name}>
      <div className="mb-6"><h1 className="text-2xl font-bold">Contas</h1><p className="text-stone-500 text-sm">Contas bancárias, carteira e cartões.</p></div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Nova conta</h2>
          <form action={createAccount} className="space-y-3">
            <div><label className="label">Nome</label><input name="name" className="input" placeholder="Ex.: Nubank" required /></div>
            <div><label className="label">Tipo</label><select name="type" className="input">
              <option value="CHECKING">Conta corrente</option><option value="CASH">Dinheiro</option><option value="SAVINGS">Poupança</option>
              <option value="CREDIT_CARD">Cartão de crédito</option><option value="INVESTMENT">Investimento</option><option value="OTHER">Outro</option>
            </select></div>
            <div><label className="label">Saldo inicial (R$)</label><input name="initialBalance" type="number" step="0.01" className="input" defaultValue="0" /></div>
            <div><label className="label">Cor</label><input name="color" type="color" className="input h-10" defaultValue="#1f9d6a" /></div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar conta</button>
          </form>
        </div>
        <div className="card p-5 xl:col-span-2">
          <table className="table"><thead><tr><th>Conta</th><th>Tipo</th><th className="text-right">Saldo inicial</th><th className="text-right">Saldo atual</th></tr></thead>
            <tbody>{balances.map(a=>(<tr key={a.id}><td className="font-medium"><span className="inline-block w-2.5 h-2.5 rounded-full mr-2" style={{backgroundColor:a.color}} />{a.name}</td><td>{a.type}</td><td className="text-right money">{brl(a.initialBalance)}</td><td className={`text-right font-semibold money ${a.balance>=0?"text-emerald-700":"text-rose-700"}`}>{brl(a.balance)}</td></tr>))}</tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
