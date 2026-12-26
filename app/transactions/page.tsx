import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { learnRule } from "@/lib/categorize";
import { calcSplits } from "@/lib/couple";
import { AttachmentControl } from "@/components/AttachmentControl";
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, CheckCircle2, Circle, Pencil, Trash2, Search, Plus, Wallet } from "lucide-react";

async function saveTransaction(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const id = String(formData.get("id") || "");
  const type = String(formData.get("type") || "EXPENSE");
  const amount = Math.abs(Number(String(formData.get("amount") || "0").replace(",", ".")));
  const date = new Date(String(formData.get("date")));
  const description = String(formData.get("description") || "").trim() || "Sem descrição";
  const accountId = String(formData.get("accountId"));
  const transferToId = String(formData.get("transferToId") || "") || null;
  const categoryId = String(formData.get("categoryId") || "") || null;
  const notes = String(formData.get("notes") || "") || null;
  const tags = String(formData.get("tags") || "").trim() || null;
  const scopeRaw = String(formData.get("scope") || "PERSONAL");
  const scope = scopeRaw === "SHARED" ? "SHARED" : "PERSONAL";
  const paidById = String(formData.get("paidById") || "") || user.id;
  const splitModeRaw = String(formData.get("splitMode") || "EQUAL");
  const splitMode = ["EQUAL", "FULL_PAYER", "FULL_OTHER"].includes(splitModeRaw) ? splitModeRaw : "EQUAL";

  const data: any = {
    householdId: hh.id, accountId, transferToId: type === "TRANSFER" ? transferToId : null,
    categoryId: type === "TRANSFER" ? null : categoryId, createdById: user.id, paidById,
    type, scope, amount, description, date, splitMode, notes, tags,
  };

  const members = await prisma.householdMember.findMany({ where: { householdId: hh.id }, select: { userId: true } });
  const memberIds = members.map(mb => mb.userId);
  const shouldSplit = scope === "SHARED" && type === "EXPENSE" && memberIds.length >= 2;

  if (id) {
    const existing = await prisma.transaction.findFirst({ where: { id, householdId: hh.id } });
    if (!existing) return;
    await prisma.transaction.update({ where: { id }, data });
    await prisma.transactionSplit.deleteMany({ where: { transactionId: id } });
    if (shouldSplit) {
      const splits = calcSplits({ mode: splitMode, amount, paidById, memberIds });
      await prisma.transactionSplit.createMany({ data: splits.map(s => ({ transactionId: id, userId: s.userId, amount: s.amount, percent: (s as any).percent ?? null })) });
    }
    if (categoryId && (existing.categoryId !== categoryId || existing.description !== description)) {
      await learnRule(hh.id, description, categoryId, type);
    }
  } else {
    const created = await prisma.transaction.create({ data });
    if (shouldSplit) {
      const splits = calcSplits({ mode: splitMode, amount, paidById, memberIds });
      await prisma.transactionSplit.createMany({ data: splits.map(s => ({ transactionId: created.id, userId: s.userId, amount: s.amount, percent: (s as any).percent ?? null })) });
    }
    if (categoryId) await learnRule(hh.id, description, categoryId, type);
  }
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/budgets"); revalidatePath("/categories"); revalidatePath("/couple");
}

async function deleteTransaction(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const id = String(formData.get("id"));
  await prisma.transaction.deleteMany({ where: { id, householdId: hh.id } });
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/budgets"); revalidatePath("/couple");
}

async function toggleReconciled(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id")); const val = String(formData.get("value")) === "true";
  await prisma.transaction.updateMany({ where: { id, householdId: hh.id }, data: { isReconciled: !val } });
  revalidatePath("/transactions");
}

export default async function TransactionsPage({ searchParams }: { searchParams: { month?: string; q?: string; type?: string; scope?: string; edit?: string; accountId?: string; categoryId?: string; reconciled?: string; tag?: string; min?: string; max?: string } }) {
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
    prisma.transaction.findMany({ where: { householdId: household.id, date: { gte: start, lte: end } }, include: { category: true, account: true, transferTo: true, attachments: true }, orderBy: [{date:"desc"},{createdAt:"desc"}] }),
    prisma.account.findMany({ where: { householdId: household.id, isActive: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ where: { householdId: household.id }, orderBy: { name: "asc" } }),
    prisma.householdMember.findMany({ where: { householdId: household.id }, include: { user: true }, orderBy: { joinedAt: "asc" } }),
  ]);
  const isCouple = members.length >= 2;
  const filtered = transactions.filter(t => {
    if (typeFilter && t.type !== typeFilter) return false;
    if (scopeFilter && t.scope !== scopeFilter) return false;
    if (searchParams.accountId && t.accountId !== searchParams.accountId) return false;
    if (searchParams.categoryId && t.categoryId !== searchParams.categoryId) return false;
    if (searchParams.reconciled === "yes" && !t.isReconciled) return false;
    if (searchParams.reconciled === "no" && t.isReconciled) return false;
    if (searchParams.min && t.amount < Number(searchParams.min.replace(",","."))) return false;
    if (searchParams.max && t.amount > Number(searchParams.max.replace(",","."))) return false;
    if (searchParams.tag && !(t.tags || "").toLowerCase().includes(searchParams.tag.toLowerCase())) return false;
    if (q && !`${t.description} ${t.category?.name||""} ${t.account.name} ${(t as any).notes||""} ${(t as any).tags||""}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const editing = editId ? transactions.find(t => t.id === editId) : null;
  const totalIncome = filtered.filter(t=>t.type==="INCOME").reduce((s,t)=>s+t.amount,0);
  const totalExpense = filtered.filter(t=>t.type==="EXPENSE").reduce((s,t)=>s+t.amount,0);
  const hasFilters = !!(q || typeFilter || scopeFilter || searchParams.accountId || searchParams.categoryId || searchParams.reconciled || searchParams.tag || searchParams.min || searchParams.max);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Movimentações</p>
          <h1 className="page-title">Transações</h1>
          <p className="page-sub">Registre entradas, saídas e transferências. Ao corrigir uma categoria, o Kash aprende a regra para o futuro.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-2 rounded-2xl bg-[var(--card)] border border-[var(--line)] px-3 py-2 shadow-card text-sm text-[var(--muted)]">
            <Wallet size={16} className="text-[#8aa30d] dark:text-[#D7F120]" />
            <span>{filtered.length} lançamentos</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="kpi"><div className="flex items-center justify-between"><div><div className="text-sm text-[var(--muted)]">Receitas (filtro)</div><div className="text-2xl font-bold text-emerald-500 money mt-2">{brl(totalIncome)}</div></div><div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center"><ArrowUpRight size={18}/></div></div></div>
        <div className="kpi"><div className="flex items-center justify-between"><div><div className="text-sm text-[var(--muted)]">Despesas (filtro)</div><div className="text-2xl font-bold text-rose-500 money mt-2">{brl(totalExpense)}</div></div><div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center"><ArrowDownLeft size={18}/></div></div></div>
        <div className="kpi"><div className="flex items-center justify-between"><div><div className="text-sm text-[var(--muted)]">Resultado (filtro)</div><div className={`text-2xl font-bold money mt-2 ${totalIncome-totalExpense>=0?"text-emerald-500":"text-rose-500"}`}>{brl(totalIncome-totalExpense)}</div></div><div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center"><ArrowLeftRight size={18}/></div></div></div>
      </div>

      <div className="card p-4 mb-6">
        <form className="flex items-end gap-3 flex-wrap">
          <div><label className="label">Mês</label><input type="month" name="month" defaultValue={month} className="input w-auto min-w-[170px]" /></div>
          <div className="flex-1 min-w-[220px]"><label className="label">Buscar</label><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input name="q" defaultValue={searchParams.q||""} placeholder="Descrição, categoria, conta, tag..." className="input pl-9" /></div></div>
          <div><label className="label">Tipo</label><select name="type" defaultValue={typeFilter} className="input w-auto min-w-[140px]"><option value="">Todos</option><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option><option value="TRANSFER">Transferência</option></select></div>
          {isCouple && <div><label className="label">Escopo</label><select name="scope" defaultValue={scopeFilter} className="input w-auto min-w-[120px]"><option value="">Todos</option><option value="PERSONAL">Pessoal</option><option value="SHARED">Casa</option></select></div>}
          <div><label className="label">Conta</label><select name="accountId" defaultValue={searchParams.accountId||""} className="input w-auto min-w-[150px]"><option value="">Todas</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
          <div><label className="label">Categoria</label><select name="categoryId" defaultValue={searchParams.categoryId||""} className="input w-auto min-w-[150px]"><option value="">Todas</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="label">Conciliação</label><select name="reconciled" defaultValue={searchParams.reconciled||""} className="input w-auto min-w-[130px]"><option value="">Todas</option><option value="yes">Conferidas</option><option value="no">Pendentes</option></select></div>
          <div><label className="label">Tag</label><input name="tag" defaultValue={searchParams.tag||""} placeholder="ex.: viagem" className="input w-28" /></div>
          <div><label className="label">Valor mín.</label><input name="min" defaultValue={searchParams.min||""} placeholder="0" className="input w-24" /></div>
          <div><label className="label">Valor máx.</label><input name="max" defaultValue={searchParams.max||""} placeholder="99999" className="input w-24" /></div>
          <div className="flex items-center gap-2"><button className="btn-primary" type="submit">Aplicar</button>{hasFilters && <a href={`/transactions?month=${month}`} className="btn-ghost">Limpar</a>}</div>
        </form>
        <details className="mt-3 text-xs text-[var(--muted)]">
          <summary className="cursor-pointer select-none">Filtros avançados (conta, categoria, tag, faixa de valor)</summary>
          <div className="mt-2">Use tags separadas por vírgula no lançamento (ex.: <code>viagem, reembolso</code>) para agrupar gastos de um evento.</div>
        </details>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit xl:sticky xl:top-6">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#8aa30d] dark:text-[#D7F120] bg-[var(--accent-soft)] px-2.5 py-1 rounded-full mb-3"><Plus size={14} /> {editing ? "Editando" : "Lançamento rápido"}</div>
              <h2 className="font-semibold text-lg text-[var(--ink)]">{editing ? "Editar transação" : "Nova transação"}</h2>
              <p className="text-sm text-[var(--muted)] mt-1">Ao salvar com categoria, o Kash cria uma regra local para reconhecer descrições parecidas.</p>
            </div>
            {editing && <a href={`/transactions?month=${month}`} className="text-xs text-[var(--muted)] hover:text-[var(--ink)] underline">Cancelar</a>}
          </div>

          <form action={saveTransaction} className="space-y-4">
            <input type="hidden" name="id" value={editing?.id || ""} />
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Tipo</label><select name="type" className="input" defaultValue={editing?.type || "EXPENSE"}><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option><option value="TRANSFER">Transferência</option></select></div>
              <div><label className="label">Data</label><input name="date" type="date" defaultValue={editing ? new Date(editing.date).toISOString().slice(0,10) : new Date().toISOString().slice(0,10)} className="input" required /></div>
            </div>
            <div><label className="label">Descrição</label><input name="description" className="input" placeholder="Ex.: Mercado, aluguel, salário" defaultValue={editing?.description||""} required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Valor (R$)</label><input name="amount" type="number" step="0.01" min="0.01" className="input" defaultValue={editing?.amount ?? ""} required placeholder="0,00" /></div>
              <div><label className="label">Conta</label><select name="accountId" className="input" defaultValue={editing?.accountId} required>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            </div>
            <div><label className="label">Categoria</label><select name="categoryId" className="input" defaultValue={editing?.categoryId||""}><option value="">Sem categoria</option>{categories.map(c=><option key={c.id} value={c.id}>{c.type === "INCOME" ? "↑" : "↓"} {c.name}</option>)}</select></div>
            <div><label className="label">Conta destino (só transferência)</label><select name="transferToId" className="input" defaultValue={editing?.transferToId||""}><option value="">—</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            {isCouple && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div><label className="label">Escopo</label><select name="scope" className="input" defaultValue={editing?.scope || "PERSONAL"}><option value="PERSONAL">Pessoal</option><option value="SHARED">Casa</option></select></div>
                <div><label className="label">Quem pagou</label><select name="paidById" className="input" defaultValue={editing?.paidById || user.id}>{members.map(mb=><option key={mb.userId} value={mb.userId}>{mb.user.name}</option>)}</select></div>
                <div><label className="label">Rateio</label><select name="splitMode" className="input" defaultValue={editing?.splitMode || "EQUAL"}><option value="EQUAL">50/50</option><option value="FULL_PAYER">100% pagador</option><option value="FULL_OTHER">100% outro</option></select></div>
              </div>
            )}
            <div><label className="label">Tags (separadas por vírgula)</label><input name="tags" className="input" defaultValue={(editing as any)?.tags || ""} placeholder="viagem, reembolso" /></div>
            <div><label className="label">Observação (opcional)</label><input name="notes" className="input" defaultValue={(editing as any)?.notes || ""} placeholder="Ex.: parcela 1/3, reembolso..." /></div>
            <button className="btn-primary w-full justify-center !py-3" type="submit">{editing ? "Salvar alterações" : "Salvar transação"}</button>
          </form>
          <div className="mt-4 flex gap-3 flex-wrap text-xs text-[var(--muted)]">
            <span>Dica: <span className="font-medium text-[var(--ink2)]">Transferência</span> move saldo sem contar como despesa.</span>
            {editing && <AttachmentControl transactionId={editing.id} attachments={(editing as any).attachments || []} />}
          </div>
        </div>

        <div className="card p-5 overflow-hidden">
          <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
            <div><h2 className="font-semibold text-lg text-[var(--ink)]">Lançamentos</h2><p className="text-sm text-[var(--muted)] mt-1">{filtered.length} transação(ões) • clique em ✓ para conciliar • clipe para anexar comprovante</p></div>
            <div className="text-xs text-[var(--muted)] bg-[var(--card2)] border border-[var(--line)] rounded-full px-3 py-1.5">Mês: {month}</div>
          </div>
          <div className="overflow-auto">
            <table className="table">
              <thead><tr><th>Data</th><th>Descrição</th><th>Conta</th><th>Categoria</th><th className="text-right">Valor</th><th className="text-right">Ações</th></tr></thead>
              <tbody>
                {filtered.map(t => {
                  const isExpense = t.type === "EXPENSE";
                  const isIncome = t.type === "INCOME";
                  return (
                    <tr key={t.id} className={editing?.id===t.id?"bg-[var(--accent-soft)]/50":"hover:bg-[var(--card2)]/70"}>
                      <td className="whitespace-nowrap text-[var(--muted)]">{new Date(t.date).toLocaleDateString("pt-BR")}</td>
                      <td>
                        <div className="flex items-start gap-3">
                          <form action={toggleReconciled} className="mt-0.5"><input type="hidden" name="id" value={t.id} /><input type="hidden" name="value" value={String(t.isReconciled)} />
                            <button title={t.isReconciled?"Conciliado (clique para desfazer)":"Marcar como conferido"} className={`rounded-full transition ${t.isReconciled?"text-emerald-600":"text-stone-300 hover:text-[var(--muted)]"}`}>{t.isReconciled ? <CheckCircle2 size={18} /> : <Circle size={18} />}</button>
                          </form>
                          <div className="min-w-0">
                            <div className="font-medium text-[var(--ink)] flex items-center gap-2 flex-wrap">
                              <span className="truncate">{t.description}</span>
                              {t.isReconciled && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-100">conferido</span>}
                              {isCouple && t.scope === "SHARED" && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[#6d8208] dark:text-[#D7F120]">Casa</span>}
                              {(t as any).installmentCount ? <span className="pill text-[10px]">parcela {(t as any).installmentIndex}/{(t as any).installmentCount}</span> : null}
                            </div>
                            <div className="text-xs text-[var(--muted)] mt-0.5">
                              {t.type === "TRANSFER" ? `Transferência → ${t.transferTo?.name || "conta"}` : (isIncome ? "Receita" : "Despesa")}
                              {(t as any).notes ? ` • ${(t as any).notes}` : ""}
                              {(t as any).tags ? ` • #${(t as any).tags.split(",").map((x:string)=>x.trim()).join(" #")}` : ""}
                            </div>
                            <AttachmentControl transactionId={t.id} attachments={(t as any).attachments || []} />
                          </div>
                        </div>
                      </td>
                      <td className="text-[var(--muted)]">{t.account.name}</td>
                      <td><span className="pill">{t.category?.name || (t.type==="TRANSFER"?"Transferência":"Sem categoria")}</span></td>
                      <td className={`text-right font-semibold whitespace-nowrap ${isIncome ? "text-emerald-500" : isExpense ? "text-rose-500" : "text-[var(--ink2)]"}`}><span className="money">{isExpense ? "- " : isIncome ? "+ " : ""}{brl(t.amount)}</span></td>
                      <td className="text-right whitespace-nowrap"><div className="inline-flex items-center gap-1">
                        <a href={`/transactions?month=${month}&edit=${t.id}`} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ink2)] hover:bg-[var(--card2)] hover:text-[var(--ink)]"><Pencil size={14} /> Editar</a>
                        <form action={deleteTransaction} className="inline"><input type="hidden" name="id" value={t.id} /><button className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"><Trash2 size={14} /> Excluir</button></form>
                      </div></td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && <tr><td colSpan={6} className="py-14 text-center"><div className="text-[var(--muted)]"><div className="font-medium">Nenhuma transação encontrada</div><div className="text-sm mt-1">Ajuste os filtros ou adicione um lançamento no formulário.</div></div></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
