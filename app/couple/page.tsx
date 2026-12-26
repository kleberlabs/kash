import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey, monthLabel } from "@/lib/format";
import { calcSettlement, calcSplits } from "@/lib/couple";
import { revalidatePath } from "next/cache";
import { Users, Plus, Trash2, Scale } from "lucide-react";

const splitLabel: Record<string, string> = {
  EQUAL: "Dividir igual",
  PERCENT: "Percentual",
  FULL_PAYER: "100% quem pagou",
  FULL_OTHER: "100% outro(a)",
};

const roleLabel: Record<string, string> = {
  ADMIN: "Admin",
  MEMBER: "Parceiro(a)",
  FILHO: "Filho(a)",
  MAE: "Mãe",
  PAI: "Pai",
  FAMILIAR: "Familiar",
};

async function createSharedExpense(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const amount = Math.abs(Number(String(formData.get("amount") || "0").replace(",", ".")));
  const description = String(formData.get("description") || "").trim() || "Despesa da casa";
  const dateRaw = String(formData.get("date") || "");
  const date = dateRaw ? new Date(`${dateRaw}T12:00:00`) : new Date();
  const accountId = String(formData.get("accountId") || "");
  const categoryId = String(formData.get("categoryId") || "") || null;
  const paidById = String(formData.get("paidById") || "") || user.id;
  const splitMode = String(formData.get("splitMode") || "EQUAL");
  if (!accountId || amount <= 0) return;

  const members = await prisma.householdMember.findMany({ where: { householdId: hh.id } });
  const memberIds = members.map(m => m.userId);
  const splits = calcSplits({ mode: splitMode, amount, paidById, memberIds });

  await prisma.transaction.create({
    data: {
      householdId: hh.id,
      accountId,
      categoryId,
      createdById: user.id,
      paidById,
      type: "EXPENSE",
      scope: "SHARED",
      amount,
      description,
      date,
      splitMode,
      splits: memberIds.length > 0 ? {
        create: splits.map(s => ({ userId: s.userId, amount: s.amount, percent: (s as any).percent ?? null })),
      } : undefined,
    },
  });
  revalidatePath("/couple");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/budgets");
}

async function deleteSharedExpense(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const id = String(formData.get("id") || "");
  if (!id) return;
  await prisma.transaction.deleteMany({ where: { id, householdId: hh.id } });
  revalidatePath("/couple");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  revalidatePath("/budgets");
}

export default async function CouplePage({ searchParams }: { searchParams: { month?: string } }) {
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return <div className="p-8">Rode o seed.</div>;
  const month = searchParams.month || monthKey(new Date());
  const [y, m] = month.split("-").map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0, 23, 59, 59);

  const [members, txs, accounts, categories] = await Promise.all([
    prisma.householdMember.findMany({ where: { householdId: hh.id }, include: { user: true }, orderBy: { joinedAt: "asc" } }),
    prisma.transaction.findMany({
      where: { householdId: hh.id, type: "EXPENSE", scope: "SHARED", date: { gte: start, lte: end } },
      include: { paidBy: true, category: true, splits: true, account: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ where: { householdId: hh.id, type: "EXPENSE" }, orderBy: { name: "asc" } }),
  ]);

  const memberIds = members.map(mb => mb.userId);
  const nameById = Object.fromEntries(members.map(mb => [mb.userId, mb.user.name]));
  const roleById = Object.fromEntries(members.map(mb => [mb.userId, roleLabel[mb.role] || mb.role]));
  const settlement = calcSettlement(
    txs.map(t => ({
      amount: t.amount,
      paidById: t.paidById,
      scope: t.scope,
      type: t.type,
      splits: t.splits.length > 0 ? t.splits : calcSplits({ mode: t.splitMode, amount: t.amount, paidById: t.paidById, memberIds }),
    })),
    memberIds
  );

  const totalShared = txs.reduce((s, t) => s + t.amount, 0);
  let headline = "Tudo equilibrado neste mês.";
  if (members.length < 2) {
    headline = "Adicione mais membros em Configurações para calcular o acerto.";
  } else if (settlement.transfers.length === 1) {
    const tr = settlement.transfers[0];
    headline = `${nameById[tr.from]} deve ${brl(tr.amount)} para ${nameById[tr.to]}`;
  } else if (settlement.transfers.length > 1) {
    headline = `${settlement.transfers.length} acertos sugeridos para equilibrar a casa`;
  }

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Compartilhado</p>
          <h1 className="page-title">Casal &amp; Família</h1>
          <p className="page-sub">Despesas da casa em {monthLabel(month)} • {members.length} membro(s) • total {brl(totalShared)}.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <a href="/settings#familia" className="btn-ghost">Gerenciar membros →</a>
          <form className="flex items-center gap-2">
            <input type="month" name="month" defaultValue={month} className="input w-auto" />
            <button className="btn-ghost" type="submit">Filtrar</button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {settlement.balances.map(bal => (
          <div key={bal.userId} className="kpi">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-medium text-[var(--ink)]">{nameById[bal.userId]}</div>
                <div className="text-[11px] text-[var(--muted)]">{roleById[bal.userId]}</div>
              </div>
              <Users size={16} className="text-[var(--muted)]" />
            </div>
            <div className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-[var(--muted)]">Pagou</span><span className="font-semibold money">{brl(bal.paid)}</span></div>
              <div className="flex justify-between"><span className="text-[var(--muted)]">Parte devida</span><span className="font-semibold money">{brl(bal.owes)}</span></div>
              <div className="flex justify-between pt-2 mt-2 border-t border-[var(--line)]">
                <span className="text-[var(--muted)]">Saldo</span>
                <span className={`font-bold money ${bal.net >= 0 ? "text-emerald-500" : "text-rose-500"}`}>{bal.net >= 0 ? "+ " : ""}{brl(bal.net)}</span>
              </div>
            </div>
          </div>
        ))}
        <div className="card p-5 bg-[var(--accent-soft)] border border-[#8aa30d]/25 dark:border-[#D7F120]/25 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#6d8208] dark:text-[#D7F120]">Resultado do mês</div>
            <Scale size={18} className="text-[#8aa30d] dark:text-[#D7F120]" />
          </div>
          <div className="text-xl font-bold text-[var(--ink)] mt-3">{headline}</div>
          {settlement.transfers.length > 1 && (
            <ul className="mt-2 space-y-1 text-xs text-[var(--ink2)]">
              {settlement.transfers.map((tr, i) => (
                <li key={i}>{nameById[tr.from]} → {nameById[tr.to]}: <span className="font-semibold money">{brl(tr.amount)}</span></li>
              ))}
            </ul>
          )}
          <div className="text-xs text-[var(--muted)] mt-3">Baseado nas despesas com escopo <span className="font-medium text-[var(--ink2)]">Casa</span>.</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-6">
        <div className="card p-5 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><Plus size={18}/></div>
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Nova despesa da casa</h2>
              <p className="text-xs text-[var(--muted)]">Já cria os splits automaticamente</p>
            </div>
          </div>
          <form action={createSharedExpense} className="space-y-3.5">
            <div><label className="label">Descrição</label><input name="description" className="input" placeholder="Ex.: Mercado, luz, aluguel" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Valor (R$)</label><input name="amount" type="number" step="0.01" min="0.01" className="input" required placeholder="0,00" /></div>
              <div><label className="label">Data</label><input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="input" required /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Quem pagou</label><select name="paidById" className="input" defaultValue={user.id}>{members.map(mb => <option key={mb.userId} value={mb.userId}>{mb.user.name}</option>)}</select></div>
              <div><label className="label">Rateio</label><select name="splitMode" className="input" defaultValue="EQUAL"><option value="EQUAL">{members.length > 2 ? `Dividir igual (${members.length})` : "50/50"}</option><option value="FULL_PAYER">100% quem pagou</option><option value="FULL_OTHER">100% outro(a)</option></select></div>
            </div>
            <div><label className="label">Conta</label><select name="accountId" className="input" required>{accounts.map(acc => <option key={acc.id} value={acc.id}>{acc.name}</option>)}</select></div>
            <div><label className="label">Categoria</label><select name="categoryId" className="input"><option value="">Sem categoria</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <button type="submit" className="btn-primary w-full justify-center">Adicionar despesa da casa</button>
          </form>
        </div>

        <div className="card p-5 overflow-auto">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Despesas compartilhadas do mês</h2>
              <p className="text-xs text-[var(--muted)] mt-0.5">{txs.length} lançamento(s) • total <span className="money">{brl(totalShared)}</span></p>
            </div>
          </div>
          <table className="table">
            <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Quem pagou</th><th>Rateio</th><th className="text-right">Valor</th><th className="text-right">Ação</th></tr></thead>
            <tbody>
              {txs.map(t => (
                <tr key={t.id}>
                  <td className="whitespace-nowrap text-[var(--muted)]">{new Date(t.date).toLocaleDateString("pt-BR")}</td>
                  <td className="font-medium text-[var(--ink)]">{t.description}</td>
                  <td><span className="pill">{t.category?.name || "—"}</span></td>
                  <td className="text-[var(--muted)]">{t.paidBy?.name || "—"}</td>
                  <td><span className="pill text-[11px]">{splitLabel[t.splitMode] || t.splitMode}</span></td>
                  <td className="text-right font-semibold money text-rose-500 whitespace-nowrap">- {brl(t.amount)}</td>
                  <td className="text-right whitespace-nowrap">
                    <form action={deleteSharedExpense} className="inline">
                      <input type="hidden" name="id" value={t.id} />
                      <button className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"><Trash2 size={14}/></button>
                    </form>
                  </td>
                </tr>
              ))}
              {txs.length === 0 && <tr><td colSpan={7} className="py-10 text-center text-[var(--muted)]">Nenhuma despesa compartilhada neste mês.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
