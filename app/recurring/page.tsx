import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { Repeat, CalendarClock, Pause, Play, Trash2, Plus, CheckCircle2 } from "lucide-react";

async function createRecurring(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const frequency = String(formData.get("frequency")||"MONTHLY");
  const monthOfYearRaw = String(formData.get("monthOfYear")||"");
  await prisma.recurringRule.create({ data: {
    householdId: hh.id,
    accountId: String(formData.get("accountId")),
    categoryId: String(formData.get("categoryId")||"") || null,
    type: String(formData.get("type")||"EXPENSE"),
    scope: "PERSONAL",
    amount: Number(String(formData.get("amount")||"0").replace(",", ".")),
    description: String(formData.get("description")||"Recorrente"),
    dayOfMonth: Math.min(28, Math.max(1, Number(formData.get("dayOfMonth")||1))),
    frequency,
    monthOfYear: frequency === "YEARLY" && monthOfYearRaw ? Math.min(12, Math.max(1, Number(monthOfYearRaw))) : null,
    isVariable: String(formData.get("isVariable")||"") === "on",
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
  const [rules, skips] = await Promise.all([
    prisma.recurringRule.findMany({ where: { householdId: hh.id, active: true } }),
    prisma.recurringSkip.findMany({ where: { householdId: hh.id, month }, select: { recurringRuleId: true } }),
  ]);
  const skippedIds = new Set(skips.map(s => s.recurringRuleId));
  for (const r of rules) {
    if (skippedIds.has(r.id)) continue;
    if ((r as any).frequency === "YEARLY" && (r as any).monthOfYear && (r as any).monthOfYear !== m) continue;
    const existing = await prisma.transaction.findFirst({ where: { householdId: hh.id, recurringRuleId: r.id, date: { gte: start, lte: end } } });
    if (existing) continue;
    const date = new Date(y, m-1, Math.min(r.dayOfMonth, 28), 12, 0, 0);
    await prisma.transaction.create({ data: {
      householdId: hh.id, accountId: r.accountId, categoryId: r.categoryId, createdById: user.id, paidById: user.id,
      type: r.type, scope: "PERSONAL", amount: r.amount, description: r.description + ((r as any).isVariable ? " (valor variável)" : ""), date, splitMode: "EQUAL", recurringRuleId: r.id,
    }});
  }
  revalidatePath("/recurring"); revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/projection");
}

async function confirmRecurring(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const ruleId = String(formData.get("ruleId") || "");
  const month = String(formData.get("month") || monthKey(new Date()));
  const amount = Math.abs(Number(String(formData.get("amount") || "0").replace(",", ".")));
  const dayRaw = String(formData.get("dayOfMonth") || "");
  if (!ruleId || amount <= 0) return;
  const rule = await prisma.recurringRule.findFirst({ where: { id: ruleId, householdId: hh.id } });
  if (!rule) return;
  const [y, m] = month.split("-").map(Number);
  const start = new Date(y, m - 1, 1); const end = new Date(y, m, 0, 23, 59, 59);
  const existing = await prisma.transaction.findFirst({ where: { householdId: hh.id, recurringRuleId: rule.id, date: { gte: start, lte: end } } });
  if (existing) return;
  const day = dayRaw ? Math.min(28, Math.max(1, Number(dayRaw))) : rule.dayOfMonth;
  const date = new Date(y, m - 1, Math.min(day, 28), 12, 0, 0);
  await prisma.transaction.create({ data: {
    householdId: hh.id,
    accountId: rule.accountId,
    categoryId: rule.categoryId,
    createdById: user.id,
    paidById: user.id,
    type: rule.type,
    scope: rule.scope || "PERSONAL",
    amount,
    description: rule.description,
    date,
    splitMode: "EQUAL",
    recurringRuleId: rule.id,
  }});
  revalidatePath("/recurring"); revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/projection");
}

async function skipRecurringMonth(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const ruleId = String(formData.get("ruleId") || "");
  const month = String(formData.get("month") || monthKey(new Date()));
  if (!ruleId || !month) return;
  const rule = await prisma.recurringRule.findFirst({ where: { id: ruleId, householdId: hh.id } });
  if (!rule) return;
  await prisma.recurringSkip.upsert({
    where: { recurringRuleId_month: { recurringRuleId: rule.id, month } },
    update: {},
    create: { householdId: hh.id, recurringRuleId: rule.id, month },
  });
  revalidatePath("/recurring"); revalidatePath("/projection"); revalidatePath("/dashboard");
}

async function unskipRecurringMonth(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const ruleId = String(formData.get("ruleId") || "");
  const month = String(formData.get("month") || monthKey(new Date()));
  if (!ruleId || !month) return;
  await prisma.recurringSkip.deleteMany({ where: { householdId: hh.id, recurringRuleId: ruleId, month } });
  revalidatePath("/recurring"); revalidatePath("/projection"); revalidatePath("/dashboard");
}

export default async function RecurringPage({ searchParams }: { searchParams: { month?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const month = searchParams.month || monthKey(new Date());
  const [y, m] = month.split("-").map(Number);
  const start = new Date(y, m - 1, 1); const end = new Date(y, m, 0, 23, 59, 59);
  const [rules, accounts, categories, monthRecurringTx, skips] = await Promise.all([
    prisma.recurringRule.findMany({ where: { householdId: hh.id }, include: { account: true, category: true }, orderBy: [{ active: "desc" }, { dayOfMonth: "asc" }] }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true } }),
    prisma.category.findMany({ where: { householdId: hh.id }, orderBy: { name: "asc" } }),
    prisma.transaction.findMany({ where: { householdId: hh.id, recurringRuleId: { not: null }, date: { gte: start, lte: end } }, select: { recurringRuleId: true } }),
    prisma.recurringSkip.findMany({ where: { householdId: hh.id, month }, select: { recurringRuleId: true } }),
  ]);
  const confirmedRuleIds = new Set(monthRecurringTx.map(t => t.recurringRuleId).filter(Boolean) as string[]);
  const skippedRuleIds = new Set(skips.map(s => s.recurringRuleId));
  const pendingRules = rules.filter(r => r.active && (!(r.frequency === "YEARLY" && r.monthOfYear) || r.monthOfYear === m) && !confirmedRuleIds.has(r.id) && !skippedRuleIds.has(r.id));
  const skippedRules = rules.filter(r => skippedRuleIds.has(r.id));
  const totalMonthly = rules.filter(r=>r.active && r.type==="EXPENSE").reduce((s,r)=>s+r.amount,0);
  const incomeMonthly = rules.filter(r=>r.active && r.type==="INCOME").reduce((s,r)=>s+r.amount,0);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Planejamento</p>
          <h1 className="page-title">Recorrentes</h1>
          <p className="page-sub">Contas fixas e receitas que se repetem todo mês.</p>
        </div>
        <form action={generateMonth} className="flex items-center gap-2 flex-wrap">
          <input type="month" name="month" defaultValue={month} className="input w-auto" />
          <button className="btn-primary" type="submit"><CalendarClock size={16}/>Gerar lançamentos do mês</button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Receitas fixas / mês</div><div className="text-2xl font-bold text-emerald-500 money mt-2">{brl(incomeMonthly)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Despesas fixas / mês</div><div className="text-2xl font-bold text-rose-500 money mt-2">{brl(totalMonthly)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Saldo fixo previsto</div><div className={`text-2xl font-bold money mt-2 ${incomeMonthly-totalMonthly>=0?"text-emerald-500":"text-rose-500"}`}>{brl(incomeMonthly-totalMonthly)}</div></div>
      </div>

      <div className="card p-5 mb-6">
        <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><CheckCircle2 size={18}/></div>
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Contas a confirmar em {month}</h2>
              <p className="text-xs text-[var(--muted)]">Revise ou ajuste o valor (especialmente contas variáveis) antes de confirmar o lançamento.</p>
            </div>
          </div>
          <span className="pill">{pendingRules.length} pendente(s)</span>
        </div>
        {pendingRules.length === 0 ? (
          <div className="text-sm text-emerald-500 flex items-center gap-2 py-2"><CheckCircle2 size={16}/> Todas as contas previstas de {month} já foram confirmadas.</div>
        ) : (
          <div className="space-y-2.5">
            {pendingRules.map(r => (
              <form key={r.id} action={confirmRecurring} className="flex items-center justify-between gap-3 flex-wrap rounded-xl bg-[var(--card2)] px-4 py-3">
                <input type="hidden" name="ruleId" value={r.id} />
                <input type="hidden" name="month" value={month} />
                <input type="hidden" name="dayOfMonth" value={r.dayOfMonth} />
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="inline-flex w-8 h-8 shrink-0 rounded-lg bg-[var(--card)] border border-[var(--line)] items-center justify-center text-xs font-semibold text-[var(--ink2)]">{r.dayOfMonth}</span>
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--ink)] flex items-center gap-2 flex-wrap">
                      <span className="truncate">{r.description}</span>
                      {r.isVariable && <span className="pill text-[10px] text-amber-600 dark:text-amber-400">variável</span>}
                      <span className="text-[11px] text-[var(--muted)]">{r.type === "INCOME" ? "receita" : "despesa"}</span>
                    </div>
                    <div className="text-xs text-[var(--muted)]">{r.account.name}{r.category ? ` • ${r.category.name}` : ""}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <input name="amount" type="number" step="0.01" min="0.01" defaultValue={r.amount.toFixed(2)} className="input w-32 money text-right" aria-label={`Valor de ${r.description}`} />
                  <button type="submit" className="btn-primary whitespace-nowrap"><CheckCircle2 size={15}/> Confirmar</button>
                  <button type="submit" formAction={skipRecurringMonth} className="btn-ghost whitespace-nowrap">Pular mês</button>
                </div>
              </form>
            ))}
          </div>
        )}
        {skippedRules.length > 0 && (
          <div className="mt-4 pt-4 border-t border-[var(--line)]">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">Puladas em {month} ({skippedRules.length})</div>
            <div className="space-y-1.5">
              {skippedRules.map(r => (
                <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--card2)]/60 px-3 py-2 text-xs">
                  <span className="text-[var(--muted)]">{r.description} • dia {r.dayOfMonth} • <span className="money">{brl(r.amount)}</span></span>
                  <form action={unskipRecurringMonth} className="inline">
                    <input type="hidden" name="ruleId" value={r.id} />
                    <input type="hidden" name="month" value={month} />
                    <button type="submit" className="text-[#8aa30d] dark:text-[#D7F120] hover:underline font-medium">Desfazer</button>
                  </form>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><Plus size={18}/></div>
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Nova recorrência</h2>
              <p className="text-xs text-[var(--muted)]">Aluguel, salário, internet...</p>
            </div>
          </div>
          <form action={createRecurring} className="space-y-4">
            <div><label className="label">Descrição</label><input name="description" className="input" placeholder="Ex.: Aluguel" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Tipo</label><select name="type" className="input"><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option></select></div>
              <div><label className="label">Frequência</label><select name="frequency" className="input"><option value="MONTHLY">Mensal</option><option value="YEARLY">Anual</option></select></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Dia do mês</label><input name="dayOfMonth" type="number" min="1" max="28" defaultValue="1" className="input" /></div>
              <div><label className="label">Mês (se anual)</label><select name="monthOfYear" className="input"><option value="">—</option>{["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"].map((n,i)=><option key={i+1} value={i+1}>{i+1} - {n}</option>)}</select></div>
            </div>
            <div><label className="label">Valor (R$)</label><input name="amount" type="number" step="0.01" className="input" required /></div>
            <label className="flex items-start gap-2 text-sm text-[var(--ink2)]">
              <input type="checkbox" name="isVariable" className="mt-1" />
              <span>Valor variável (ex.: luz, água). O valor salvo é uma estimativa — você pode ajustar o lançamento depois.</span>
            </label>
            <div><label className="label">Conta</label><select name="accountId" className="input">{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="label">Categoria</label><select name="categoryId" className="input"><option value="">Sem</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar recorrência</button>
          </form>
          <p className="text-xs text-[var(--muted)] mt-4">“Gerar lançamentos do mês” cria as transações deste mês (pula as que já foram geradas por esta regra). Para contas variáveis (luz/água/IPVA parcelado mensalmente), marque “valor variável” e ajuste o valor no lançamento quando chegar a fatura.</p>
        </div>

        <div className="card p-5 overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Regras cadastradas</h2>
              <p className="text-sm text-[var(--muted)] mt-1">Pausar não apaga, só impede a geração automática.</p>
            </div>
          </div>
          <table className="table">
            <thead><tr><th>Dia</th><th>Descrição</th><th>Conta</th><th>Categoria</th><th className="text-right">Valor</th><th className="text-right">Ações</th></tr></thead>
            <tbody>{rules.map(r=>(
              <tr key={r.id} className={!r.active?"opacity-50":""}>
                <td><span className="inline-flex w-8 h-8 rounded-lg bg-[var(--card2)] items-center justify-center text-xs font-semibold text-[var(--ink2)]">{r.dayOfMonth}</span></td>
                <td>
                  <div className="font-medium text-[var(--ink)]">{r.description}</div>
                  <div className="text-xs text-[var(--muted)]">
                    {(r as any).frequency === "YEARLY" ? `Anual • mês ${(r as any).monthOfYear || "?"}` : "Mensal"}
                    {(r as any).isVariable ? " • valor variável" : ""}
                    {!r.active ? " • pausada" : ""}
                  </div>
                </td>
                <td className="text-[var(--muted)]">{r.account.name}</td>
                <td><span className="pill">{r.category?.name||"—"}</span></td>
                <td className={`text-right font-semibold money ${r.type==="INCOME"?"text-emerald-500":"text-rose-500"}`}>{r.type==="INCOME"?"+ ":"- "}{brl(r.amount)}</td>
                <td className="text-right whitespace-nowrap">
                  <form action={toggleRecurring} className="inline mr-1"><input type="hidden" name="id" value={r.id}/><input type="hidden" name="active" value={String(r.active)}/>
                    <button className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ink2)] hover:bg-[var(--card2)]">{r.active?<Pause size={14}/>:<Play size={14}/>}{r.active?"Pausar":"Ativar"}</button>
                  </form>
                  <form action={deleteRecurring} className="inline"><input type="hidden" name="id" value={r.id}/>
                    <button className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"><Trash2 size={14}/>Excluir</button>
                  </form>
                </td>
              </tr>
            ))}
            {rules.length===0 && <tr><td colSpan={6} className="py-10 text-center text-[var(--muted)]">Nenhuma recorrência cadastrada.</td></tr>}</tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
