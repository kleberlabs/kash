import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { brl, monthKey } from "@/lib/format";
import { summarizeCards } from "@/lib/cards";
import { calcInvestmentTaxes } from "@/lib/investments";
import { PrivacyToggle } from "@/components/PrivacyToggle";
import { BrandMark } from "@/components/BrandMark";
import Link from "next/link";
import { ArrowUpRight, CreditCard, TrendingUp, Wallet, CalendarClock, Receipt } from "lucide-react";

export default async function WidgetPage() {
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return <div className="p-6 text-sm">Household não encontrado.</div>;

  const [accounts, allTx, assets, movements, recurring, scheduledDividends] = await Promise.all([
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id }, orderBy: { date: "desc" } }),
    prisma.investmentAsset.findMany({ where: { householdId: hh.id } }),
    prisma.investmentMovement.findMany({ where: { householdId: hh.id }, include: { asset: true } }),
    prisma.recurringRule.findMany({ where: { householdId: hh.id, active: true }, orderBy: { dayOfMonth: "asc" } }),
    prisma.scheduledDividend.findMany({ where: { householdId: hh.id, status: "SCHEDULED" }, orderBy: { payDate: "asc" } }),
  ]);

  const cashBalance = accounts.reduce((sum, a) => {
    let bal = a.initialBalance;
    for (const t of allTx) {
      if (t.accountId === a.id) {
        if (t.type === "INCOME") bal += t.amount;
        if (t.type === "EXPENSE" || t.type === "TRANSFER") bal -= t.amount;
      }
      if (t.transferToId === a.id && t.type === "TRANSFER") bal += t.amount;
    }
    return sum + bal;
  }, 0);

  const investCurrent = assets.reduce((s, a) => s + a.quantity * a.currentPrice, 0);
  const investCost = assets.reduce((s, a) => s + a.quantity * a.avgPrice, 0);
  const investProfit = investCurrent - investCost;
  const totalWealth = cashBalance + investCurrent;

  const cards = summarizeCards(accounts, allTx);
  const cardsToPay = cards.reduce((s, c) => s + c.toPay, 0);

  const today = new Date().getDate();
  const upcoming = recurring
    .filter(r => r.type === "EXPENSE" && r.dayOfMonth >= today && r.dayOfMonth <= today + 7)
    .slice(0, 4);

  const nowStart = new Date();
  nowStart.setHours(0, 0, 0, 0);
  const in7Days = new Date(nowStart);
  in7Days.setDate(in7Days.getDate() + 7);
  const upcomingDivs = scheduledDividends.filter(d => {
    const dt = new Date(d.payDate);
    return dt >= nowStart && dt <= in7Days;
  });

  const taxes = calcInvestmentTaxes(movements as any, assets);
  const thisMonth = monthKey(new Date());
  const thisMonthTax = taxes.rows.find(r => r.month === thisMonth);

  return (
    <div className="min-h-screen p-4 flex justify-center">
      <div className="w-full max-w-[400px] space-y-3">
        <div className="card p-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BrandMark className="w-8 h-8" />
            <div>
              <div className="text-sm font-bold text-[var(--ink)] leading-tight">Kash Widget</div>
              <div className="text-[11px] text-[var(--muted)]">{user.name} • local-first</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <PrivacyToggle />
            <Link href="/dashboard" className="btn-ghost !px-2.5 !py-1.5 text-xs">
              Abrir <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>

        <div className="card p-5 bg-[#141816] text-white border-[#2a322f]">
          <div className="text-xs uppercase tracking-wider opacity-70">Patrimônio total</div>
          <div className="text-3xl font-bold mt-1 money">{brl(totalWealth)}</div>
          <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-white/10 text-xs">
            <div>
              <div className="opacity-70">Contas</div>
              <div className="font-semibold money mt-0.5">{brl(cashBalance)}</div>
            </div>
            <div>
              <div className="opacity-70">Investimentos</div>
              <div className="font-semibold money mt-0.5">
                {brl(investCurrent)}{" "}
                <span className={investProfit >= 0 ? "text-emerald-400" : "text-rose-400"}>
                  ({investProfit >= 0 ? "+" : ""}{investCost > 0 ? ((investProfit / investCost) * 100).toFixed(1) : "0"}%)
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Link href="/cards" className="card p-3.5 hover:bg-[var(--card2)] transition">
            <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]"><CreditCard size={14} /> Faturas</div>
            <div className={`text-lg font-bold mt-1 money ${cardsToPay > 0 ? "text-rose-500" : "text-emerald-500"}`}>{brl(cardsToPay)}</div>
          </Link>
          <Link href="/investments" className="card p-3.5 hover:bg-[var(--card2)] transition">
            <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]"><Receipt size={14} /> DARF ({thisMonth})</div>
            <div className={`text-lg font-bold mt-1 money ${thisMonthTax && thisMonthTax.darfDue >= 10 ? "text-amber-500" : "text-emerald-500"}`}>
              {thisMonthTax && thisMonthTax.darfDue >= 10 ? brl(thisMonthTax.darfDue) : "Nada a pagar"}
            </div>
          </Link>
        </div>

        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] flex items-center gap-1.5">
              <CalendarClock size={14} /> Próximos 7 dias
            </div>
            <Link href="/recurring" className="text-xs text-[#8aa30d] dark:text-[#D7F120] hover:underline">Ver tudo</Link>
          </div>
          {upcoming.length === 0 && upcomingDivs.length === 0 ? (
            <div className="text-xs text-[var(--muted)] py-2">Nenhum vencimento ou provento previsto nos próximos 7 dias.</div>
          ) : (
            <div className="space-y-1.5">
              {upcomingDivs.map(d => (
                <div key={d.id} className="flex items-center justify-between text-xs rounded-lg bg-emerald-500/10 px-3 py-2">
                  <span className="truncate text-[var(--ink)]">{new Date(d.payDate).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} • Provento {d.ticker}</span>
                  <span className="font-semibold money text-emerald-500">+ {brl(d.estimatedTotal)}</span>
                </div>
              ))}
              {upcoming.map(r => (
                <div key={r.id} className="flex items-center justify-between text-xs rounded-lg bg-[var(--card2)] px-3 py-2">
                  <span className="truncate text-[var(--ink)]">Dia {r.dayOfMonth} • {r.description}</span>
                  <span className="font-semibold money text-rose-500">- {brl(r.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <Link href="/transactions" className="btn-primary justify-center !py-2"><Wallet size={14} /> Lançar</Link>
          <Link href="/investments" className="btn-ghost justify-center !py-2"><TrendingUp size={14} /> Carteira</Link>
          <Link href="/projection" className="btn-ghost justify-center !py-2"><CalendarClock size={14} /> Projeção</Link>
        </div>
      </div>
    </div>
  );
}
