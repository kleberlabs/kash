import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { Wallet, Plus, Landmark, PiggyBank, CreditCard, Banknote } from "lucide-react";

async function createAccount(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.account.create({ data: {
    householdId: hh.id,
    name: String(formData.get("name")||"Conta"),
    type: String(formData.get("type")||"CHECKING"),
    initialBalance: Number(String(formData.get("initialBalance")||"0").replace(",",".")),
    color: String(formData.get("color")||"#18a86f"),
  }});
  revalidatePath("/accounts"); revalidatePath("/dashboard");
}

const typeLabel: Record<string,string> = { CHECKING:"Conta corrente", CASH:"Dinheiro", SAVINGS:"Poupança", CREDIT_CARD:"Cartão de crédito", INVESTMENT:"Investimento", OTHER:"Outro" };
function TypeIcon({type}:{type:string}) {
  const cls="text-stone-500";
  if (type==="CASH") return <Banknote size={16} className={cls}/>;
  if (type==="CREDIT_CARD") return <CreditCard size={16} className={cls}/>;
  if (type==="SAVINGS" || type==="INVESTMENT") return <PiggyBank size={16} className={cls}/>;
  return <Landmark size={16} className={cls}/>;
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
  const total = balances.reduce((s,a)=>s+a.balance,0);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-brand-700 mb-1">Patrimônio</p>
          <h1 className="page-title">Contas</h1>
          <p className="page-sub">Onde seu dinheiro está: banco, carteira, cartão e investimentos.</p>
        </div>
        <div className="kpi min-w-[220px]">
          <div className="text-sm text-stone-500">Saldo total</div>
          <div className={`text-2xl font-bold mt-1 money ${total>=0?"text-ink":"text-rose-700"}`}>{brl(total)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center"><Plus size={18}/></div>
            <div>
              <h2 className="font-semibold text-ink">Nova conta</h2>
              <p className="text-xs text-stone-500">Adicione uma conta ou carteira</p>
            </div>
          </div>
          <form action={createAccount} className="space-y-4">
            <div><label className="label">Nome</label><input name="name" className="input" placeholder="Ex.: Nubank, Carteira..." required /></div>
            <div><label className="label">Tipo</label><select name="type" className="input">
              <option value="CHECKING">Conta corrente</option><option value="CASH">Dinheiro</option><option value="SAVINGS">Poupança</option>
              <option value="CREDIT_CARD">Cartão de crédito</option><option value="INVESTMENT">Investimento</option><option value="OTHER">Outro</option>
            </select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Saldo inicial (R$)</label><input name="initialBalance" type="number" step="0.01" className="input" defaultValue="0" /></div>
              <div><label className="label">Cor</label><input name="color" type="color" className="input h-[42px] py-1" defaultValue="#18a86f" /></div>
            </div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar conta</button>
          </form>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {balances.map(a=>(
              <div key={a.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{backgroundColor:`${a.color}1A`, color:a.color}}>
                      <Wallet size={20} />
                    </div>
                    <div>
                      <div className="font-semibold text-ink">{a.name}</div>
                      <div className="text-xs text-stone-500 flex items-center gap-1 mt-0.5"><TypeIcon type={a.type}/> {typeLabel[a.type]||a.type}</div>
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full mt-2" style={{backgroundColor:a.color}} />
                </div>
                <div className="mt-5">
                  <div className="text-xs text-stone-500">Saldo atual</div>
                  <div className={`text-2xl font-bold mt-1 money ${a.balance>=0?"text-stone-900":"text-rose-700"}`}>{brl(a.balance)}</div>
                </div>
                <div className="mt-3 text-xs text-stone-400">Saldo inicial: <span className="money">{brl(a.initialBalance)}</span></div>
              </div>
            ))}
          </div>
          {balances.length===0 && <div className="card p-10 text-center text-stone-400">Nenhuma conta cadastrada.</div>}
        </div>
      </div>
    </AppShell>
  );
}
