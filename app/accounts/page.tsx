import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { Plus, Pencil } from "lucide-react";
import { AccountAvatar, AccountLogo } from "@/components/AccountAvatar";
import { DeleteAccountButton } from "@/components/DeleteAccountButton";
import { BANKS } from "@/lib/banks";

async function saveAccount(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name")||"Conta").trim();
  const type = String(formData.get("type")||"CHECKING");
  const icon = String(formData.get("icon")||"wallet");
  const bank = BANKS.find(b=>b.key===icon);
  const color = bank ? bank.color : String(formData.get("color")||"#6b7a74");
  const initialBalance = Number(String(formData.get("initialBalance")||"0").replace(",","."));
  const closingDayRaw = String(formData.get("closingDay")||"");
  const dueDayRaw = String(formData.get("dueDay")||"");
  const creditLimitRaw = String(formData.get("creditLimit")||"");
  const closingDay = closingDayRaw ? Math.min(28, Math.max(1, Number(closingDayRaw))) : null;
  const dueDay = dueDayRaw ? Math.min(28, Math.max(1, Number(dueDayRaw))) : null;
  const creditLimit = creditLimitRaw ? Math.max(0, Number(creditLimitRaw.replace(",", "."))) || null : null;
  const data = { name, type, icon, color, initialBalance, closingDay, dueDay, creditLimit, householdId: hh.id };
  if (id) {
    await prisma.account.updateMany({ where: { id, householdId: hh.id }, data: { name, type, icon, color, initialBalance, closingDay, dueDay, creditLimit } });
  } else {
    await prisma.account.create({ data });
  }
  revalidatePath("/accounts"); revalidatePath("/dashboard"); revalidatePath("/transactions"); revalidatePath("/cards");
}

async function deleteAccount(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id")||"");
  if (!id) return;
  await prisma.$transaction([
    prisma.transaction.updateMany({ where: { householdId: hh.id, transferToId: id }, data: { transferToId: null } }),
    prisma.transaction.deleteMany({ where: { householdId: hh.id, accountId: id } }),
    prisma.recurringRule.deleteMany({ where: { householdId: hh.id, accountId: id } }),
    prisma.account.deleteMany({ where: { id, householdId: hh.id } }),
  ]);
  revalidatePath("/accounts");
  revalidatePath("/dashboard");
  revalidatePath("/cards");
  revalidatePath("/transactions");
  revalidatePath("/recurring");
  revalidatePath("/projection");
}

const typeLabel: Record<string,string> = { CHECKING:"Conta corrente", CASH:"Dinheiro", SAVINGS:"Poupança", CREDIT_CARD:"Cartão de crédito", BENEFIT:"Vale-Alimentação / Refeição", INVESTMENT:"Investimento", OTHER:"Outro" };

export default async function AccountsPage({ searchParams }: { searchParams: { edit?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const accounts = await prisma.account.findMany({ where: { householdId: hh.id }, orderBy: { createdAt: "asc" } });
  const txs = await prisma.transaction.findMany({ where: { householdId: hh.id } });
  const recurrings = await prisma.recurringRule.findMany({ where: { householdId: hh.id }, select: { accountId: true } });
  const balances = accounts.map(a => {
    let bal = a.initialBalance;
    let txCount = 0;
    for (const t of txs) {
      if (t.accountId === a.id) { txCount++; if (t.type==="INCOME") bal+=t.amount; if (t.type==="EXPENSE") bal-=t.amount; if (t.type==="TRANSFER") bal-=t.amount; }
      if (t.transferToId === a.id && t.type==="TRANSFER") bal+=t.amount;
    }
    const recurringCount = recurrings.filter(r => r.accountId === a.id).length;
    return { ...a, balance: bal, txCount, recurringCount };
  });
  const total = balances.reduce((s,a)=>s+a.balance,0);
  const editing = searchParams.edit ? balances.find(a=>a.id===searchParams.edit) : null;

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Patrimônio</p>
          <h1 className="page-title">Contas</h1>
          <p className="page-sub">Onde seu dinheiro está: banco, carteira, cartão e investimentos.</p>
        </div>
        <div className="kpi min-w-[220px]">
          <div className="text-sm text-[var(--muted)]">Saldo total</div>
          <div className={`text-2xl font-bold mt-1 money ${total>=0?"text-[var(--ink)]":"text-rose-500"}`}>{brl(total)}</div>
        </div>
      </div>

      {balances.some(a=>a.type==="CREDIT_CARD" || a.type==="BENEFIT") && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3"><h2 className="font-semibold text-[var(--ink)]">Meus cartões &amp; benefícios</h2><a href="/cards" className="text-sm text-[#8aa30d] dark:text-[#D7F120] hover:underline font-medium">Ver faturas →</a></div>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {balances.filter(a=>a.type==="CREDIT_CARD" || a.type==="BENEFIT").map(a => {
              const isBenefit = a.type === "BENEFIT";
              return (
              <div key={a.id} className="relative w-[280px] shrink-0 rounded-2xl p-5 text-white shadow-soft overflow-hidden" style={{background:`linear-gradient(135deg, ${a.color || "#6b7a74"}, #141816)`}}>
                <div className="absolute -right-8 -bottom-10 w-32 h-32 rounded-full bg-white/10" />
                <div className="relative flex items-center justify-between">
                  <AccountLogo icon={a.icon} name={a.name} size="md" />
                  <span className="text-[10px] uppercase tracking-widest opacity-80">{isBenefit ? "Benefício VA/VR" : "Cartão"}</span>
                </div>
                <div className="relative mt-8 text-lg font-semibold truncate">{a.name}</div>
                <div className="relative mt-4 flex items-end justify-between">
                  <div>
                    <div className="text-[10px] uppercase opacity-70">{isBenefit ? "Saldo disponível" : "Saldo / fatura em aberto"}</div>
                    <div className={`text-xl font-bold money ${a.balance<0?"text-rose-200":""}`}>{brl(a.balance)}</div>
                  </div>
                  {!isBenefit && <span className="text-[11px] opacity-75">{(a as any).closingDay ? `fecha ${(a as any).closingDay}` : "ciclo não definido"}</span>}
                </div>
                {!isBenefit && a.creditLimit && a.creditLimit > 0 ? (
                  <div className="relative mt-2 pt-2 border-t border-white/15 flex items-center justify-between text-[11px] opacity-90">
                    <span>Disponível: <span className="font-semibold money">{brl(Math.max(0, a.creditLimit - Math.max(0, -a.balance)))}</span></span>
                    <span className="opacity-75 money">Limite {brl(a.creditLimit)}</span>
                  </div>
                ) : null}
              </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[420px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{background:"var(--accent-soft)", color:"#8aa30d"}}><Plus size={18}/></div>
            <div>
              <h2 className="font-semibold text-[var(--ink)]">{editing ? "Editar conta" : "Nova conta"}</h2>
              <p className="text-xs text-[var(--muted)]">Escolha o banco para aplicar logo e cor</p>
            </div>
          </div>
          <form action={saveAccount} className="space-y-4">
            <input type="hidden" name="id" value={editing?.id || ""} />
            <div><label className="label">Nome</label><input name="name" className="input" placeholder="Ex.: Nubank, Carteira..." defaultValue={editing?.name || ""} required /></div>
            <div>
              <label className="label">Banco / ícone</label>
              <select name="icon" className="input" defaultValue={editing?.icon || "outro"}>
                {BANKS.map(b => <option key={b.key} value={b.key}>{b.name}</option>)}
              </select>
              <p className="text-[11px] text-[var(--muted)] mt-1">A cor do banco é aplicada automaticamente (você pode ajustar em "Outro").</p>
            </div>
            <div><label className="label">Tipo</label><select name="type" className="input" defaultValue={editing?.type || "CHECKING"}>
              <option value="CHECKING">Conta corrente</option><option value="CASH">Dinheiro</option><option value="SAVINGS">Poupança</option>
              <option value="CREDIT_CARD">Cartão de crédito</option><option value="BENEFIT">Vale-Alimentação / Refeição</option><option value="INVESTMENT">Investimento</option><option value="OTHER">Outro</option>
            </select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Saldo inicial (R$)</label><input name="initialBalance" type="number" step="0.01" className="input" defaultValue={editing?.initialBalance ?? 0} /></div>
              <div><label className="label">Cor (se "Outro")</label><input name="color" type="color" className="input h-[42px] py-1" defaultValue={editing?.color || "#6b7a74"} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Fecha fatura dia (cartão)</label><input name="closingDay" type="number" min="1" max="28" className="input" defaultValue={(editing as any)?.closingDay ?? ""} placeholder="ex.: 10" /></div>
              <div><label className="label">Vence fatura dia (cartão)</label><input name="dueDay" type="number" min="1" max="28" className="input" defaultValue={(editing as any)?.dueDay ?? ""} placeholder="ex.: 20" /></div>
            </div>
            <div><label className="label">Limite do cartão (R$)</label><input name="creditLimit" type="number" step="0.01" min="0" className="input" defaultValue={(editing as any)?.creditLimit ?? ""} placeholder="ex.: 5000,00" /></div>
            <div className="flex gap-2">
              <button className="btn-primary flex-1 justify-center" type="submit">{editing ? "Salvar alterações" : "Salvar conta"}</button>
              {editing && <a href="/accounts" className="btn-ghost">Cancelar</a>}
            </div>
          </form>
          <p className="text-xs text-[var(--muted)] mt-4">Ao excluir uma conta com lançamentos ou recorrentes, o sistema pede confirmação antes de apagar o histórico vinculado.</p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {balances.map(a=>(
              <div key={a.id} className="card p-5 hover:shadow-soft transition">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <AccountAvatar name={a.name} icon={a.icon} color={a.color} type={a.type} size="lg" />
                    <div>
                      <div className="font-semibold text-[var(--ink)]">{a.name}</div>
                      <div className="text-xs text-[var(--muted)] mt-0.5">{typeLabel[a.type]||a.type}</div>
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full mt-2" style={{backgroundColor:a.color}} />
                </div>
                <div className="mt-5">
                  <div className="text-xs text-[var(--muted)]">Saldo atual</div>
                  <div className={`text-2xl font-bold mt-1 money ${a.balance>=0?"text-[var(--ink)]":"text-rose-500"}`}>{brl(a.balance)}</div>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <div className="text-xs text-[var(--muted)]">Inicial: <span className="money">{brl(a.initialBalance)}</span></div>
                  <div className="flex items-center gap-2">
                    <a href={`/accounts?edit=${a.id}`} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--muted)] hover:bg-[var(--card2)]"><Pencil size={14}/>Editar</a>
                    <DeleteAccountButton id={a.id} name={a.name} txCount={a.txCount} recurringCount={a.recurringCount} action={deleteAccount} />
                  </div>
                </div>
              </div>
            ))}
          </div>
          {balances.length===0 && <div className="card p-10 text-center text-[var(--muted)]">Nenhuma conta cadastrada.</div>}
        </div>
      </div>
    </AppShell>
  );
}
