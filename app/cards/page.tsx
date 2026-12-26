import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { summarizeCards, dueLabel } from "@/lib/cards";
import { AccountAvatar, AccountLogo } from "@/components/AccountAvatar";
import { revalidatePath } from "next/cache";
import { CreditCard, CalendarClock, CheckCircle2, ArrowRight } from "lucide-react";

async function payInvoice(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const cardId = String(formData.get("cardId"));
  const sourceId = String(formData.get("sourceId"));
  const amount = Number(String(formData.get("amount") || "0").replace(",", "."));
  if (!cardId || !sourceId || amount <= 0) return;
  const [card, source] = await Promise.all([
    prisma.account.findFirst({ where: { id: cardId, householdId: hh.id } }),
    prisma.account.findFirst({ where: { id: sourceId, householdId: hh.id } }),
  ]);
  if (!card || !source || card.id === source.id) return;
  await prisma.transaction.create({ data: {
    householdId: hh.id, accountId: source.id, transferToId: card.id,
    categoryId: null, createdById: user.id, paidById: user.id,
    type: "TRANSFER", scope: "PERSONAL", amount, description: `Pagamento fatura ${card.name}`, date: new Date(), splitMode: "EQUAL",
  }});
  revalidatePath("/cards"); revalidatePath("/dashboard"); revalidatePath("/transactions"); revalidatePath("/projection");
}

export default async function CardsPage() {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id);
  if (!hh) return <div className="p-8">Rode o seed.</div>;
  const [accounts, allTx] = await Promise.all([
    prisma.account.findMany({ where: { householdId: hh.id }, orderBy: { createdAt: "asc" } }),
    prisma.transaction.findMany({ where: { householdId: hh.id }, orderBy: { date: "desc" } }),
  ]);
  const cards = summarizeCards(accounts, allTx);
  const sources = accounts.filter(a => a.type !== "CREDIT_CARD" && a.isActive);
  const totalToPay = cards.reduce((s, c) => s + c.toPay, 0);
  const totalOpen = cards.reduce((s, c) => s + (c.open?.spent || 0), 0);
  const totalClosed = cards.reduce((s, c) => s + (c.closed?.spent || 0), 0);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div><p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Cartões</p><h1 className="page-title">Faturas</h1><p className="page-sub">Ciclo por cartão: fatura aberta, fechada, vencimento e pagamento. Defina fechamento/vencimento em Contas → Editar.</p></div>
        <div className="kpi min-w-[220px]"><div className="text-sm text-[var(--muted)]">Total a pagar</div><div className={`text-2xl font-bold mt-1 money ${totalToPay>0?"text-rose-500":"text-emerald-500"}`}>{brl(totalToPay)}</div><div className="text-xs text-[var(--muted)] mt-1">Aberta {brl(totalOpen)} • fechada {brl(totalClosed)}</div></div>
      </div>

      {cards.length === 0 && <div className="card p-10 text-center text-[var(--muted)]">Nenhum cartão de crédito cadastrado. Adicione um cartão em Contas e defina os dias de fechamento e vencimento.</div>}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {cards.map(c => {
          const a = c.account;
          const logo = <AccountLogo icon={a.icon} name={a.name} size="lg" />;
          const closedDue = c.closed ? dueLabel(c.closed.due) : "sem ciclo";
          return (
            <div key={a.id} className="card p-6 relative overflow-hidden">
              <div className="absolute -right-12 -top-12 w-40 h-40 rounded-full opacity-10" style={{ background: a.color || "#D7F120" }} />
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  {logo}
                  <div>
                    <div className="font-semibold text-lg text-[var(--ink)]">{a.name}</div>
                    <div className="text-xs text-[var(--muted)]">Fecha dia {a.closingDay || 10} • vence dia {a.dueDay || Math.min(28, (a.closingDay || 10) + 10)}</div>
                  </div>
                </div>
                <div className={`pill ${c.toPay > 0 ? "text-rose-500" : "text-emerald-500"}`}>{c.toPay > 0 ? "a pagar" : "quitado"}</div>
              </div>
              <div className="relative mt-6 rounded-2xl p-5 text-white" style={{ background: `linear-gradient(135deg, ${a.color || "#6b7a74"}, #141816)` }}>
                <div className="flex items-center justify-between"><CreditCard size={20} className="opacity-80" /><span className="text-[11px] uppercase tracking-wider opacity-75">Fatura atual</span></div>
                <div className="text-3xl font-bold mt-4 money">{brl(c.toPay)}</div>
                <div className="text-xs opacity-80 mt-3">Aberta {brl(c.open?.spent || 0)} • Fechada {brl(c.closed?.spent || 0)} {c.closed ? `• ${closedDue}` : ""}</div>
              </div>
              {c.limit != null && c.limitPct != null && c.availableLimit != null && (
                <div className="relative mt-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-[var(--muted)]">Uso do limite: <span className="font-semibold text-[var(--ink)] money">{brl(c.usedLimit)}</span> / <span className="money">{brl(c.limit)}</span> ({Math.round(c.limitPct)}%)</span>
                    <span className="text-[var(--muted)]">Disponível: <span className={`font-semibold money ${c.availableLimit <= 0 ? "text-rose-500" : "text-emerald-500"}`}>{brl(c.availableLimit)}</span></span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[var(--card2)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${c.limitPct >= 90 ? "bg-rose-500" : c.limitPct >= 75 ? "bg-amber-500" : "bg-emerald-500"}`}
                      style={{ width: `${Math.min(100, Math.max(0, c.limitPct))}%` }}
                    />
                  </div>
                </div>
              )}
              <div className="relative mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-[var(--card2)] p-3"><div className="text-xs text-[var(--muted)]">Fechamento da atual</div><div className="font-semibold mt-1">{c.open ? new Date(c.open.close).toLocaleDateString("pt-BR") : "—"}</div></div>
                <div className="rounded-xl bg-[var(--card2)] p-3"><div className="text-xs text-[var(--muted)]">Vencimento (fechada)</div><div className="font-semibold mt-1">{c.closed ? new Date(c.closed.due).toLocaleDateString("pt-BR") : "—"} <span className="text-xs font-normal text-[var(--muted)]">{closedDue}</span></div></div>
              </div>
              {c.toPay > 0 && sources.length > 0 && (
                <div className="relative mt-5">
                  <form action={payInvoice} className="flex items-end gap-2 flex-wrap">
                    <div className="flex-1 min-w-[150px]"><label className="label">Pagar da conta</label><select name="sourceId" className="input">{sources.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
                    <div className="w-32"><label className="label">Valor</label><input name="amount" type="number" step="0.01" defaultValue={c.toPay.toFixed(2)} className="input" /></div>
                    <input type="hidden" name="cardId" value={a.id} />
                    <button className="btn-primary"><CheckCircle2 size={15}/> Pagar fatura</button>
                  </form>
                  {c.closed && c.closed.spent > 0 && Math.abs(c.closed.spent - c.toPay) > 0.01 && (
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--muted)] flex-wrap">
                      <span>Fatura fechada: <span className="font-medium text-[var(--ink2)] money">{brl(c.closed.spent)}</span> • Total no cartão: <span className="font-medium text-[var(--ink2)] money">{brl(c.toPay)}</span></span>
                      <form action={payInvoice} className="inline">
                        <input type="hidden" name="cardId" value={a.id} />
                        <input type="hidden" name="sourceId" value={sources[0].id} />
                        <input type="hidden" name="amount" value={c.closed.spent.toFixed(2)} />
                        <button type="submit" className="text-[#8aa30d] dark:text-[#D7F120] hover:underline font-medium">Quitar só fechada ({sources[0].name})</button>
                      </form>
                    </div>
                  )}
                </div>
              )}
              {c.toPay <= 0 && <div className="relative mt-5 text-sm text-emerald-500 flex items-center gap-2"><CheckCircle2 size={16}/> Nenhuma fatura pendente neste cartão.</div>}
              <details className="relative mt-4 pt-3 border-t border-[var(--line)] text-xs text-[var(--muted)]">
                <summary className="cursor-pointer select-none font-medium text-[var(--ink2)] hover:text-[var(--ink)]">Ver lançamentos do ciclo ({(c.open?.transactions.length || 0) + (c.closed?.transactions.length || 0)})</summary>
                <div className="mt-3 space-y-4">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">Fatura aberta ({c.open?.transactions.length || 0})</div>
                    {c.open && c.open.transactions.length > 0 ? (
                      <div className="space-y-1.5">
                        {c.open.transactions.map(t => (
                          <div key={t.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--card2)] px-3 py-2">
                            <div className="min-w-0 truncate"><span className="text-[var(--muted)] mr-2">{new Date(t.date).toLocaleDateString("pt-BR")}</span><span className="text-[var(--ink)]">{t.description}</span></div>
                            <span className={`font-semibold money whitespace-nowrap ${t.transferToId === a.id && t.type === "TRANSFER" ? "text-emerald-500" : "text-rose-500"}`}>{t.transferToId === a.id && t.type === "TRANSFER" ? "+ " : "- "}{brl(t.amount)}</span>
                          </div>
                        ))}
                      </div>
                    ) : <div className="text-[var(--muted)] italic">Nenhum lançamento neste ciclo.</div>}
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] mb-1.5">Fatura fechada ({c.closed?.transactions.length || 0})</div>
                    {c.closed && c.closed.transactions.length > 0 ? (
                      <div className="space-y-1.5">
                        {c.closed.transactions.map(t => (
                          <div key={t.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--card2)] px-3 py-2">
                            <div className="min-w-0 truncate"><span className="text-[var(--muted)] mr-2">{new Date(t.date).toLocaleDateString("pt-BR")}</span><span className="text-[var(--ink)]">{t.description}</span></div>
                            <span className={`font-semibold money whitespace-nowrap ${t.transferToId === a.id && t.type === "TRANSFER" ? "text-emerald-500" : "text-rose-500"}`}>{t.transferToId === a.id && t.type === "TRANSFER" ? "+ " : "- "}{brl(t.amount)}</span>
                          </div>
                        ))}
                      </div>
                    ) : <div className="text-[var(--muted)] italic">Nenhum lançamento neste ciclo.</div>}
                  </div>
                </div>
              </details>
              <div className="relative mt-3 pt-3 border-t border-[var(--line)] text-xs text-[var(--muted)] flex items-center gap-2"><CalendarClock size={14}/> Os gastos do cartão entram nos ciclos automaticamente pelo dia de fechamento.</div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
