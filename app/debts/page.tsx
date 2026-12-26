import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { summarizeDebts } from "@/lib/debts";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { HandCoins, Plus, Pencil, Trash2, CheckCircle2, AlertTriangle, CalendarClock } from "lucide-react";

const kindLabel: Record<string, string> = {
  LOAN: "Empréstimo",
  FINANCING: "Financiamento",
  AGREEMENT: "Acordo",
  CARD: "Cartão / rotativo",
  OTHER: "Outro",
};

function defaultDueDate(dueDay: number) {
  const now = new Date();
  const d = Math.min(28, Math.max(1, dueDay || 10));
  const candidate = new Date(now.getFullYear(), now.getMonth(), d, 12, 0, 0);
  if (candidate < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
    return new Date(now.getFullYear(), now.getMonth() + 1, d, 12, 0, 0);
  }
  return candidate;
}

async function saveDebt(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;

  const id = String(formData.get("id") || "").trim();
  const name = String(formData.get("name") || "").trim() || "Dívida";
  const creditor = String(formData.get("creditor") || "").trim() || null;
  const kind = String(formData.get("kind") || "LOAN");
  const totalAmount = Math.max(0, Number(String(formData.get("totalAmount") || "0").replace(",", ".")));
  const remainingRaw = String(formData.get("remainingAmount") || "").trim();
  const remainingAmount = remainingRaw
    ? Math.max(0, Number(remainingRaw.replace(",", ".")))
    : totalAmount;
  const monthlyPayment = Math.max(0, Number(String(formData.get("monthlyPayment") || "0").replace(",", ".")));
  const interestRaw = String(formData.get("interestRate") || "").trim();
  const interestRate = interestRaw ? Math.max(0, Number(interestRaw.replace(",", "."))) : null;
  const totalInstRaw = String(formData.get("totalInstallments") || "").trim();
  const totalInstallments = totalInstRaw ? Math.max(1, Math.round(Number(totalInstRaw))) : null;
  const paidInstallments = Math.max(0, Math.round(Number(formData.get("paidInstallments") || "0")));
  const dueDay = Math.min(28, Math.max(1, Math.round(Number(formData.get("dueDay") || "10"))));
  const nextDueRaw = String(formData.get("nextDueDate") || "").trim();
  const nextDueDate = nextDueRaw ? new Date(`${nextDueRaw}T12:00:00`) : defaultDueDate(dueDay);
  const notes = String(formData.get("notes") || "").trim() || null;
  const status = remainingAmount <= 0.01 ? "PAID" : "ACTIVE";

  const data = {
    name,
    creditor,
    kind,
    totalAmount,
    remainingAmount,
    monthlyPayment,
    interestRate,
    totalInstallments,
    paidInstallments,
    dueDay,
    nextDueDate,
    status,
    notes,
  };

  if (id) {
    await prisma.debt.updateMany({ where: { id, householdId: hh.id }, data });
    revalidatePath("/debts");
    revalidatePath("/dashboard");
    revalidatePath("/projection");
    redirect("/debts");
  }

  await prisma.debt.create({ data: { householdId: hh.id, ...data } });
  revalidatePath("/debts");
  revalidatePath("/dashboard");
  revalidatePath("/projection");
}

async function payDebtInstallment(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;

  const id = String(formData.get("id") || "").trim();
  if (!id) return;
  const debt = await prisma.debt.findFirst({ where: { id, householdId: hh.id } });
  if (!debt) return;

  const amountRaw = String(formData.get("amount") || "").trim();
  const amount = amountRaw
    ? Math.max(0, Number(amountRaw.replace(",", ".")))
    : (debt.monthlyPayment > 0 ? debt.monthlyPayment : debt.remainingAmount);
  if (amount <= 0) return;

  const accountId = String(formData.get("accountId") || "").trim();
  const nextRemaining = Math.max(0, +(debt.remainingAmount - amount).toFixed(2));
  const nextStatus = nextRemaining <= 0.01 ? "PAID" : "ACTIVE";
  const baseDue = debt.nextDueDate ? new Date(debt.nextDueDate) : defaultDueDate(debt.dueDay);
  const nextDueDate = nextStatus === "PAID"
    ? null
    : new Date(baseDue.getFullYear(), baseDue.getMonth() + 1, Math.min(28, Math.max(1, debt.dueDay || 10)), 12, 0, 0);

  await prisma.debt.update({
    where: { id: debt.id },
    data: {
      remainingAmount: nextRemaining,
      paidInstallments: debt.paidInstallments + 1,
      nextDueDate,
      status: nextStatus,
    },
  });

  if (accountId) {
    const acc = await prisma.account.findFirst({ where: { id: accountId, householdId: hh.id } });
    if (acc) {
      await prisma.transaction.create({
        data: {
          householdId: hh.id,
          accountId: acc.id,
          createdById: user.id,
          paidById: user.id,
          type: "EXPENSE",
          scope: "PERSONAL",
          amount,
          description: `Parcela ${debt.name}`,
          date: new Date(),
          splitMode: "EQUAL",
          tags: "divida",
        },
      });
    }
  }

  revalidatePath("/debts");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/projection");
}

async function deleteDebt(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const id = String(formData.get("id") || "").trim();
  if (!id) return;
  await prisma.debt.deleteMany({ where: { id, householdId: hh.id } });
  revalidatePath("/debts");
  revalidatePath("/dashboard");
  revalidatePath("/projection");
}

export default async function DebtsPage({ searchParams }: { searchParams: { edit?: string } }) {
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return <div className="p-8">Rode o seed.</div>;

  const threeMonthsAgo = new Date();
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

  const [debts, accounts, recentIncomes] = await Promise.all([
    prisma.debt.findMany({
      where: { householdId: hh.id },
      orderBy: [{ status: "asc" }, { nextDueDate: "asc" }, { createdAt: "desc" }],
    }),
    prisma.account.findMany({
      where: { householdId: hh.id, isActive: true, type: { not: "CREDIT_CARD" } },
      orderBy: { name: "asc" },
    }),
    prisma.transaction.findMany({
      where: { householdId: hh.id, type: "INCOME", date: { gte: threeMonthsAgo } },
      select: { amount: true, date: true },
    }),
  ]);

  const incomeByMonth = new Map<string, number>();
  for (const t of recentIncomes) {
    const d = new Date(t.date);
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    incomeByMonth.set(mk, (incomeByMonth.get(mk) || 0) + t.amount);
  }
  const avgMonthlyIncome = incomeByMonth.size > 0
    ? Array.from(incomeByMonth.values()).reduce((s, v) => s + v, 0) / incomeByMonth.size
    : 0;

  const summary = summarizeDebts(debts, avgMonthlyIncome);
  const editing = searchParams.edit ? debts.find(d => d.id === searchParams.edit) : null;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Planejamento</p>
          <h1 className="page-title">Dívidas e financiamentos</h1>
          <p className="page-sub">Acompanhe saldo devedor, comprometimento da renda e data prevista para zerar suas dívidas.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="kpi">
          <div className="text-sm text-[var(--muted)]">Saldo devedor total</div>
          <div className={`text-2xl font-bold mt-2 money ${summary.totalRemaining > 0 ? "text-rose-500" : "text-emerald-500"}`}>{brl(summary.totalRemaining)}</div>
          <div className="text-xs text-[var(--muted)] mt-1">{summary.paidPct.toFixed(0)}% já quitado</div>
        </div>
        <div className="kpi">
          <div className="text-sm text-[var(--muted)]">Comprometimento mensal</div>
          <div className="text-2xl font-bold mt-2 money text-[var(--ink)]">{brl(summary.monthlyCommitment)}</div>
          <div className="text-xs text-[var(--muted)] mt-1">
            {summary.incomeCommitmentPct != null
              ? `${summary.incomeCommitmentPct.toFixed(1)}% da renda média`
              : "Sem renda recente para %"}
          </div>
        </div>
        <div className="kpi">
          <div className="text-sm text-[var(--muted)]">Livre de dívidas em</div>
          <div className="text-2xl font-bold mt-2 text-[#8aa30d] dark:text-[#D7F120]">
            {summary.debtFreeDate
              ? summary.debtFreeDate.toLocaleDateString("pt-BR", { month: "short", year: "numeric" })
              : (summary.activeCount === 0 ? "Quitado!" : "—")}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">{summary.activeCount} ativa(s)</div>
        </div>
        <div className="kpi">
          <div className="text-sm text-[var(--muted)]">Status</div>
          <div className={`text-2xl font-bold mt-2 ${summary.overdueCount > 0 ? "text-rose-500" : "text-emerald-500"}`}>
            {summary.overdueCount > 0 ? `${summary.overdueCount} atrasada(s)` : "Em dia"}
          </div>
          <div className="text-xs text-[var(--muted)] mt-1">{summary.paidCount} quitada(s)</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[390px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit xl:sticky xl:top-6">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center">
                {editing ? <Pencil size={18} /> : <Plus size={18} />}
              </div>
              <div>
                <h2 className="font-semibold text-[var(--ink)]">{editing ? `Editar dívida` : "Nova dívida"}</h2>
                <p className="text-xs text-[var(--muted)]">Empréstimo, financiamento ou acordo</p>
              </div>
            </div>
            {editing && <a href="/debts" className="text-xs text-[var(--muted)] hover:text-[var(--ink)] underline">Cancelar</a>}
          </div>

          <form key={editing?.id || "new"} action={saveDebt} className="space-y-3">
            <input type="hidden" name="id" value={editing?.id || ""} />
            <div><label className="label">Nome</label><input name="name" className="input" placeholder="Ex.: Financiamento carro" defaultValue={editing?.name || ""} required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Credor</label><input name="creditor" className="input" placeholder="Ex.: Banco X" defaultValue={editing?.creditor || ""} /></div>
              <div>
                <label className="label">Tipo</label>
                <select name="kind" className="input" defaultValue={editing?.kind || "LOAN"}>
                  <option value="LOAN">Empréstimo</option>
                  <option value="FINANCING">Financiamento</option>
                  <option value="AGREEMENT">Acordo</option>
                  <option value="CARD">Cartão / rotativo</option>
                  <option value="OTHER">Outro</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Valor total (R$)</label><input name="totalAmount" type="number" step="0.01" min="0" className="input" defaultValue={editing?.totalAmount ?? ""} required placeholder="0,00" /></div>
              <div><label className="label">Saldo restante (R$)</label><input name="remainingAmount" type="number" step="0.01" min="0" className="input" defaultValue={editing?.remainingAmount ?? ""} placeholder="auto = total" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Parcela mensal (R$)</label><input name="monthlyPayment" type="number" step="0.01" min="0" className="input" defaultValue={editing?.monthlyPayment ?? ""} placeholder="0,00" /></div>
              <div><label className="label">Juros % a.m. (opc.)</label><input name="interestRate" type="number" step="0.01" min="0" className="input" defaultValue={editing?.interestRate ?? ""} placeholder="ex.: 1,9" /></div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div><label className="label">Total parc.</label><input name="totalInstallments" type="number" min="1" className="input" defaultValue={editing?.totalInstallments ?? ""} placeholder="ex.: 36" /></div>
              <div><label className="label">Pagas</label><input name="paidInstallments" type="number" min="0" className="input" defaultValue={editing?.paidInstallments ?? 0} /></div>
              <div><label className="label">Dia venc.</label><input name="dueDay" type="number" min="1" max="28" className="input" defaultValue={editing?.dueDay ?? 10} /></div>
            </div>
            <div><label className="label">Próximo vencimento</label><input name="nextDueDate" type="date" className="input" defaultValue={editing?.nextDueDate ? new Date(editing.nextDueDate).toISOString().slice(0, 10) : ""} /></div>
            <div><label className="label">Observações</label><input name="notes" className="input" defaultValue={editing?.notes || ""} placeholder="Contrato, taxa efetiva, etc." /></div>
            <button type="submit" className="btn-primary w-full justify-center">{editing ? "Salvar alterações" : "Cadastrar dívida"}</button>
          </form>
        </div>

        <div className="space-y-4">
          {debts.length === 0 && (
            <div className="card p-10 text-center text-[var(--muted)]">
              <HandCoins size={28} className="mx-auto mb-2 opacity-60" />
              <div className="font-medium">Nenhuma dívida cadastrada</div>
              <div className="text-sm mt-1">Cadastre empréstimos, financiamentos ou acordos para acompanhar a quitação.</div>
            </div>
          )}

          {debts.map(d => {
            const isPaid = d.status === "PAID" || d.remainingAmount <= 0.01;
            const due = d.nextDueDate ? new Date(d.nextDueDate) : null;
            const overdue = !isPaid && due != null && new Date(due.getFullYear(), due.getMonth(), due.getDate()) < startOfToday;
            const paidPct = d.totalAmount > 0 ? Math.min(100, Math.max(0, ((d.totalAmount - d.remainingAmount) / d.totalAmount) * 100)) : 0;

            return (
              <div key={d.id} className={`card p-5 ${editing?.id === d.id ? "ring-1 ring-[#8aa30d] dark:ring-[#D7F120]" : ""} ${isPaid ? "opacity-75" : ""}`}>
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-lg text-[var(--ink)]">{d.name}</h3>
                      <span className="pill text-[11px]">{kindLabel[d.kind] || d.kind}</span>
                      {isPaid && <span className="pill text-[11px] text-emerald-500"><CheckCircle2 size={12} className="mr-1" /> Quitada</span>}
                      {overdue && <span className="pill text-[11px] text-rose-500"><AlertTriangle size={12} className="mr-1" /> Em atraso</span>}
                    </div>
                    <div className="text-xs text-[var(--muted)] mt-1">
                      {d.creditor ? `${d.creditor} • ` : ""}
                      {d.totalInstallments ? `${d.paidInstallments}/${d.totalInstallments} parcelas` : `${d.paidInstallments} pagamento(s)`}
                      {d.interestRate ? ` • ${d.interestRate}% a.m.` : ""}
                      {!isPaid && due ? ` • próx. venc.: ${due.toLocaleDateString("pt-BR")}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <a href={`/debts?edit=${d.id}`} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[var(--ink2)] hover:bg-[var(--card2)]"><Pencil size={14} /> Editar</a>
                    <form action={deleteDebt} className="inline">
                      <input type="hidden" name="id" value={d.id} />
                      <button className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"><Trash2 size={14} /></button>
                    </form>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-baseline justify-between text-sm mb-1.5 flex-wrap gap-2">
                    <span className="text-[var(--muted)]">Restante: <span className="font-bold text-[var(--ink)] money">{brl(d.remainingAmount)}</span> de <span className="money">{brl(d.totalAmount)}</span></span>
                    <span className="text-xs font-semibold money text-[#8aa30d] dark:text-[#D7F120]">{paidPct.toFixed(0)}% pago</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[var(--card2)] overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${isPaid ? "bg-emerald-500" : overdue ? "bg-rose-500" : "bg-[#8aa30d] dark:bg-[#D7F120]"}`} style={{ width: `${paidPct}%` }} />
                  </div>
                </div>

                {!isPaid && (
                  <form action={payDebtInstallment} className="mt-4 pt-4 border-t border-[var(--line)] flex items-end gap-2 flex-wrap">
                    <input type="hidden" name="id" value={d.id} />
                    <div className="w-32">
                      <label className="label text-xs">Valor pago</label>
                      <input name="amount" type="number" step="0.01" min="0.01" defaultValue={(d.monthlyPayment > 0 ? d.monthlyPayment : d.remainingAmount).toFixed(2)} className="input money" />
                    </div>
                    <div className="flex-1 min-w-[160px]">
                      <label className="label text-xs">Lançar saída na conta (opcional)</label>
                      <select name="accountId" className="input">
                        <option value="">Só abater dívida</option>
                        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </div>
                    <button type="submit" className="btn-primary whitespace-nowrap"><CalendarClock size={15} /> Registrar pagamento</button>
                  </form>
                )}

                {d.notes && <div className="mt-3 text-xs text-[var(--muted)]">{d.notes}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
