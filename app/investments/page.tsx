import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl, monthKey, monthLabel } from "@/lib/format";
import { makeSnapshot } from "@/lib/snapshots";
import { calcInvestmentTaxes, buildDividendCalendar, buildIncomeRuler } from "@/lib/investments";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Plus, Trash2, TrendingUp, Coins, BarChart3, Target, CalendarClock, Upload, Pencil, Receipt, CalendarDays, AlertTriangle, CheckCircle2 } from "lucide-react";
import { UpdatePriceButton } from "@/components/InvestmentPriceTools";
import { ImportInvestClient } from "@/components/ImportInvestClient";
import { SnowballSimulator } from "@/components/SnowballSimulator";
import { TickerTape } from "@/components/TickerTape";
import { SyncDividendsButton } from "@/components/SyncDividendsButton";

async function saveAsset(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id")||"").trim();
  const rawTicker = String(formData.get("ticker")||"").trim().toUpperCase();
  if (!rawTicker && !id) return;
  const quantity = Number(String(formData.get("quantity")||"0").replace(",", "."));
  const avgPrice = Number(String(formData.get("avgPrice")||"0").replace(",", "."));
  const currentPriceRaw = String(formData.get("currentPrice")||"").trim();
  const currentPrice = currentPriceRaw ? Number(currentPriceRaw.replace(",", ".")) : avgPrice;
  const targetPctRaw = String(formData.get("targetPct")||"").trim();
  const targetPct = targetPctRaw ? Math.min(100, Math.max(0, Number(targetPctRaw.replace(",", ".")))) : null;
  const kind = String(formData.get("kind")||"STOCK");

  if (id) {
    const existing = await prisma.investmentAsset.findFirst({ where: { id, householdId: hh.id } });
    if (!existing) return;
    let ticker = rawTicker || existing.ticker;
    if (ticker !== existing.ticker) {
      const collision = await prisma.investmentAsset.findFirst({ where: { householdId: hh.id, ticker, NOT: { id } } });
      if (collision) ticker = existing.ticker;
    }
    const name = String(formData.get("name")||"").trim() || ticker;
    await prisma.investmentAsset.update({
      where: { id },
      data: { ticker, name, kind, quantity, avgPrice, currentPrice, targetPct },
    });
    await makeSnapshot(hh.id);
    revalidatePath("/investments"); revalidatePath("/dashboard");
    redirect("/investments");
  }

  const name = String(formData.get("name")||"").trim() || rawTicker;
  await prisma.investmentAsset.upsert({
    where: { householdId_ticker: { householdId: hh.id, ticker: rawTicker } },
    update: { name, kind, quantity, avgPrice, currentPrice, targetPct },
    create: { householdId: hh.id, ticker: rawTicker, name, kind, quantity, avgPrice, currentPrice, targetPct },
  });
  await makeSnapshot(hh.id);
  revalidatePath("/investments"); revalidatePath("/dashboard");
}

async function setTarget(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id"));
  const raw = String(formData.get("targetPct")||"");
  const targetPct = raw ? Math.min(100, Math.max(0, Number(raw.replace(",", ".")))) : null;
  await prisma.investmentAsset.updateMany({ where: { id, householdId: hh.id }, data: { targetPct } });
  revalidatePath("/investments");
}

async function addMovement(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const assetId = String(formData.get("assetId")||"");
  const asset = await prisma.investmentAsset.findFirst({ where: { id: assetId, householdId: hh.id } });
  if (!asset) return;
  const type = String(formData.get("type")||"BUY");
  const quantity = Number(String(formData.get("quantity")||"0").replace(",", "."));
  const price = Number(String(formData.get("price")||"0").replace(",", "."));
  const total = type === "DIVIDEND" ? Number(String(formData.get("total")||"0").replace(",", ".")) : quantity * price;
  const date = new Date(String(formData.get("date")||new Date().toISOString().slice(0,10)) + "T12:00:00");
  await prisma.$transaction([
    prisma.investmentMovement.create({ data: { householdId: hh.id, assetId, type, quantity: type==="DIVIDEND"?0:quantity, price, total, date, notes: String(formData.get("notes")||"")||null } }),
    prisma.investmentAsset.update({
      where: { id: assetId },
      data: type === "BUY"
        ? { quantity: asset.quantity + quantity, avgPrice: (asset.quantity + quantity) > 0 ? ((asset.quantity * asset.avgPrice) + (quantity * price)) / (asset.quantity + quantity) : price, currentPrice: price }
        : type === "SELL"
        ? { quantity: Math.max(0, asset.quantity - quantity), currentPrice: price }
        : {},
    }),
  ]);
  await makeSnapshot(hh.id);
  revalidatePath("/investments"); revalidatePath("/dashboard");
}

async function deleteAsset(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.investmentAsset.deleteMany({ where: { id: String(formData.get("id")), householdId: hh.id } });
  revalidatePath("/investments");
}

async function addAutoPlan(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const assetId = String(formData.get("assetId"));
  const asset = await prisma.investmentAsset.findFirst({ where: { id: assetId, householdId: hh.id } });
  if (!asset) return;
  const amount = Number(String(formData.get("amount")||"0").replace(",", "."));
  if (amount <= 0) return;
  await prisma.investmentAutoPlan.create({ data: { householdId: hh.id, assetId, amount, dayOfMonth: Math.min(28, Math.max(1, Number(formData.get("dayOfMonth")||5))) } });
  revalidatePath("/investments"); revalidatePath("/projection");
}

async function toggleAutoPlan(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const p = await prisma.investmentAutoPlan.findFirst({ where: { id: String(formData.get("id")), householdId: hh.id } });
  if (!p) return;
  await prisma.investmentAutoPlan.update({ where: { id: p.id }, data: { active: !p.active } });
  revalidatePath("/investments"); revalidatePath("/projection");
}

async function deleteAutoPlan(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.investmentAutoPlan.deleteMany({ where: { id: String(formData.get("id")), householdId: hh.id } });
  revalidatePath("/investments"); revalidatePath("/projection");
}

async function runAutoPlans() {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const month = monthKey(new Date());
  const [plans, accounts] = await Promise.all([
    prisma.investmentAutoPlan.findMany({ where: { householdId: hh.id, active: true }, include: { asset: true } }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const cash = accounts.find(a => a.type === "CHECKING" || a.type === "CASH") || accounts[0];
  if (!cash) return;
  for (const p of plans) {
    const exists = await prisma.investmentMovement.findFirst({ where: { householdId: hh.id, assetId: p.assetId, type: "BUY", notes: `aporte ${p.asset.ticker} ${month}`, date: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } } });
    if (exists) continue;
    const price = p.asset.currentPrice || p.asset.avgPrice || 1;
    const qty = p.amount / price;
    await prisma.$transaction([
      prisma.investmentMovement.create({ data: { householdId: hh.id, assetId: p.assetId, type: "BUY", quantity: qty, price, total: p.amount, date: new Date(), notes: `aporte ${p.asset.ticker} ${month}` } }),
      prisma.investmentAsset.update({ where: { id: p.assetId }, data: { quantity: p.asset.quantity + qty, avgPrice: ((p.asset.quantity * p.asset.avgPrice) + p.amount) / (p.asset.quantity + qty || 1) } }),
      prisma.transaction.create({ data: { householdId: hh.id, accountId: cash.id, createdById: user.id, paidById: user.id, type: "EXPENSE", scope: "PERSONAL", amount: p.amount, description: `Aporte ${p.asset.ticker}`, date: new Date(), splitMode: "EQUAL", tags: "investimento" } }),
    ]);
  }
  await makeSnapshot(hh.id);
  revalidatePath("/investments"); revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/projection");
}

async function confirmScheduledDividend(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const id = String(formData.get("id") || "");
  if (!id) return;
  const sched = await prisma.scheduledDividend.findFirst({ where: { id, householdId: hh.id } });
  if (!sched || sched.status === "RECEIVED") return;
  const totalRaw = String(formData.get("total") || "").trim();
  const total = totalRaw ? Math.max(0, Number(totalRaw.replace(",", "."))) : sched.estimatedTotal;
  if (total <= 0) return;

  await prisma.$transaction([
    prisma.scheduledDividend.update({ where: { id: sched.id }, data: { status: "RECEIVED", estimatedTotal: total } }),
    prisma.investmentMovement.create({
      data: {
        householdId: hh.id,
        assetId: sched.assetId,
        type: "DIVIDEND",
        quantity: 0,
        price: sched.perShare,
        total,
        date: sched.payDate,
        notes: `${sched.kind} confirmado (${sched.ticker})`,
      },
    }),
  ]);
  await makeSnapshot(hh.id);
  revalidatePath("/investments"); revalidatePath("/dashboard"); revalidatePath("/widget");
}

async function addScheduledDividend(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const assetId = String(formData.get("assetId") || "");
  const asset = await prisma.investmentAsset.findFirst({ where: { id: assetId, householdId: hh.id } });
  if (!asset) return;
  const payDateRaw = String(formData.get("payDate") || "");
  const exDateRaw = String(formData.get("exDate") || "");
  const kind = String(formData.get("kind") || "DIVIDEND");
  const total = Math.max(0, Number(String(formData.get("estimatedTotal") || "0").replace(",", ".")));
  if (!payDateRaw || total <= 0) return;
  const payDate = new Date(`${payDateRaw}T12:00:00`);
  const exDate = exDateRaw ? new Date(`${exDateRaw}T12:00:00`) : null;
  const perShare = asset.quantity > 0 ? +(total / asset.quantity).toFixed(6) : total;
  await prisma.scheduledDividend.upsert({
    where: { assetId_payDate_kind: { assetId: asset.id, payDate, kind } },
    update: { exDate, perShare, estimatedTotal: total, status: "SCHEDULED", source: "MANUAL" },
    create: {
      householdId: hh.id,
      assetId: asset.id,
      ticker: asset.ticker,
      kind,
      exDate,
      payDate,
      perShare,
      estimatedTotal: total,
      status: "SCHEDULED",
      source: "MANUAL",
    },
  });
  revalidatePath("/investments"); revalidatePath("/dashboard"); revalidatePath("/widget");
}

const kindLabel: Record<string,string> = { CRYPTO:"Cripto", STOCK:"Ação B3", FII:"FII", ETF:"ETF", FIXED:"Renda fixa" };

export default async function InvestmentsPage({ searchParams }: { searchParams: { edit?: string } }) {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const [assets, movements, allMovements, scheduledDividends, accounts, txs, plans, snapshots] = await Promise.all([
    prisma.investmentAsset.findMany({ where: { householdId: hh.id }, orderBy: [{ kind: "asc" }, { ticker: "asc" }] }),
    prisma.investmentMovement.findMany({ where: { householdId: hh.id }, include: { asset: true }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 25 }),
    prisma.investmentMovement.findMany({ where: { householdId: hh.id }, include: { asset: true }, orderBy: [{ date: "desc" }] }),
    prisma.scheduledDividend.findMany({ where: { householdId: hh.id, status: "SCHEDULED" }, orderBy: { payDate: "asc" } }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id } }),
    prisma.investmentAutoPlan.findMany({ where: { householdId: hh.id }, include: { asset: true } }),
    prisma.investmentSnapshot.findMany({ where: { householdId: hh.id }, orderBy: { date: "asc" }, take: 24 }),
  ]);
  const editing = searchParams.edit ? assets.find(a => a.id === searchParams.edit) : null;
  const taxes = calcInvestmentTaxes(allMovements as any, assets);
  const divCal = buildDividendCalendar(allMovements as any);
  const incomeRuler = buildIncomeRuler(allMovements as any);
  const incompleteAssets = assets.filter(a => a.quantity <= 0 || a.avgPrice <= 0);
  const tickerItems = assets
    .filter(a => a.currentPrice > 0)
    .map(a => ({
      ticker: a.ticker,
      price: a.currentPrice,
      changePct: a.avgPrice > 0 ? ((a.currentPrice - a.avgPrice) / a.avgPrice) * 100 : 0,
    }));
  const cash = accounts.reduce((s,a) => {
    let bal = a.initialBalance;
    for (const t of txs) {
      if (t.accountId===a.id) { if (t.type==="INCOME") bal+=t.amount; if (t.type==="EXPENSE"||t.type==="TRANSFER") bal-=t.amount; }
      if (t.transferToId===a.id && t.type==="TRANSFER") bal+=t.amount;
    }
    return s + bal;
  }, 0);
  const invested = assets.reduce((s,a)=>s+a.quantity*a.avgPrice,0);
  const current = assets.reduce((s,a)=>s+a.quantity*a.currentPrice,0);
  const result = current - invested;
  const dividends = await prisma.investmentMovement.aggregate({ where: { householdId: hh.id, type: "DIVIDEND" }, _sum: { total: true } });
  const divTotal = dividends._sum.total || 0;
  const totalWealth = cash + current;
  const byKind = Object.entries(assets.reduce<Record<string,number>>((acc,a)=>{ acc[a.kind]=(acc[a.kind]||0)+a.quantity*a.currentPrice; return acc; },{})).sort((a,b)=>b[1]-a[1]);
  const cdiRef = snapshots.length > 1 ? snapshots[snapshots.length-1].cdiAccum : 0;
  const vsCdi = result - cdiRef;
  const targetSum = assets.reduce((s,a)=>s+(a.targetPct||0),0);
  const maxSnap = Math.max(...snapshots.map(s=>s.totalValue), 1);

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div><p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Patrimônio</p><h1 className="page-title">Investimentos</h1><p className="page-sub">BTC e ações B3 — cotação automática (B3 ~15 min, BTC ao vivo), aportes, proventos, impostos e simulador.</p></div>
        <div className="flex gap-2 flex-wrap"><UpdatePriceButton /><SyncDividendsButton /><a href="/widget" className="btn-ghost">Abrir widget</a><a href="/api/export/transactions" className="btn-ghost">Exportar</a></div>
      </div>

      <TickerTape items={tickerItems} />

      {incompleteAssets.length > 0 && (
        <div className="card p-4 mb-6 border-amber-500/30 bg-amber-500/5 flex items-center justify-between gap-3 flex-wrap text-sm">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <AlertTriangle size={16} />
            <span>Pendências: <strong>{incompleteAssets.length} ativo(s)</strong> sem quantidade ou preço médio informado ({incompleteAssets.map(a => a.ticker).join(", ")}).</span>
          </div>
          <a href={`/investments?edit=${incompleteAssets[0].id}`} className="text-xs font-semibold text-[#8aa30d] dark:text-[#D7F120] hover:underline">Corrigir agora →</a>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Valor atual da carteira</div><div className="text-2xl font-bold mt-2 money text-[var(--ink)]">{brl(current)}</div><div className="text-xs text-[var(--muted)] mt-2">{assets.length} ativos</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Total investido (custo)</div><div className="text-2xl font-bold mt-2 money text-[var(--ink2)]">{brl(invested)}</div><div className="text-xs text-[var(--muted)] mt-2">Proventos: <span className="text-emerald-500 money">{brl(divTotal)}</span></div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Resultado</div><div className={`text-2xl font-bold mt-2 money ${result>=0?"text-emerald-500":"text-rose-500"}`}>{result>=0?"+ ":""}{brl(result)} <span className="text-sm">({invested>0?((result/invested)*100).toFixed(1):"0"}%)</span></div><div className="text-xs text-[var(--muted)] mt-2">vs CDI (~10,5% a.a.): <span className={vsCdi>=0?"text-emerald-500":"text-rose-500"}>{vsCdi>=0?"+ ":""}{brl(vsCdi)}</span></div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Patrimônio total</div><div className="text-2xl font-bold mt-2 money text-[#8aa30d] dark:text-[#D7F120]">{brl(totalWealth)}</div><div className="text-xs text-[var(--muted)] mt-2">Caixa {brl(cash)} + carteira {brl(current)}</div></div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6 mb-6">
        <div className="card p-5 h-fit">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div className="flex items-center gap-2"><div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{background:"var(--accent-soft)", color:"#8aa30d"}}>{editing ? <Pencil size={18}/> : <Plus size={18}/>}</div><div><h2 className="font-semibold text-[var(--ink)]">{editing ? `Editar ativo (${editing.ticker})` : "Novo ativo"}</h2><p className="text-xs text-[var(--muted)]">{editing ? "Ajuste quantidade, preço médio, cotação ou alvo" : "BTC, PETR4, VALE3, IVVB11..."}</p></div></div>
            {editing && <a href="/investments" className="text-xs text-[var(--muted)] hover:text-[var(--ink)] underline">Cancelar</a>}
          </div>
          <form key={editing?.id || "new"} action={saveAsset} className="space-y-3">
            <input type="hidden" name="id" value={editing?.id || ""} />
            <div className="grid grid-cols-2 gap-3"><div><label className="label">Ticker</label><input name="ticker" className="input uppercase" placeholder="BTC / PETR4" defaultValue={editing?.ticker || ""} required /></div><div><label className="label">Classe</label><select name="kind" className="input" defaultValue={editing?.kind || "CRYPTO"}><option value="CRYPTO">Cripto (BTC)</option><option value="STOCK">Ação B3</option><option value="FII">FII</option><option value="ETF">ETF</option><option value="FIXED">Renda fixa</option></select></div></div>
            <div><label className="label">Nome</label><input name="name" className="input" placeholder="Ex.: Bitcoin, Petrobras PN" defaultValue={editing?.name || ""} /></div>
            <div className="grid grid-cols-3 gap-3"><div><label className="label">Qtd</label><input name="quantity" type="number" step="any" className="input" defaultValue={editing ? editing.quantity : "0"} /></div><div><label className="label">Preço médio</label><input name="avgPrice" type="number" step="any" className="input" defaultValue={editing ? editing.avgPrice : "0"} /></div><div><label className="label">Preço atual</label><input name="currentPrice" type="number" step="any" className="input" defaultValue={editing ? editing.currentPrice : ""} placeholder="auto" /></div></div>
            <div><label className="label">Alocação-alvo % (opcional)</label><input name="targetPct" type="number" step="0.1" min="0" max="100" className="input" defaultValue={editing?.targetPct ?? ""} placeholder="ex.: 20" /></div>
            <button className="btn-primary w-full justify-center" type="submit">{editing ? "Salvar alterações" : "Salvar ativo"}</button>
          </form>
          <p className="text-[11px] text-[var(--muted)] mt-3">O botão “Atualizar cotações” consulta a B3 e a CoinGecko/Binance automaticamente ao abrir a tela e a cada minuto durante o pregão.</p>
        </div>

        <div className="card p-5 overflow-auto">
          <div className="flex items-center justify-between mb-4 gap-3 flex-wrap"><div><h2 className="font-semibold text-[var(--ink)]">Posições</h2><p className="text-xs text-[var(--muted)] mt-0.5">Quantidade, preço médio, cotação e resultado</p></div>{targetSum > 0 && <span className="pill">Alvo somado: {targetSum.toFixed(0)}%</span>}</div>
          <table className="table">
            <thead><tr><th>Ativo</th><th>Classe</th><th className="text-right">Qtd</th><th className="text-right">Preço médio</th><th className="text-right">Preço atual</th><th className="text-right">Valor atual</th><th className="text-right">Resultado</th><th className="text-right">Alvo</th><th className="text-right">Ações</th></tr></thead>
            <tbody>{assets.map(a => {
              const val = a.quantity * a.currentPrice; const cost = a.quantity * a.avgPrice; const res = val - cost; const pct = cost>0?(res/cost)*100:0;
              const share = current>0?(val/current)*100:0;
              const drift = a.targetPct ? share - a.targetPct : 0;
              return <tr key={a.id} className={editing?.id === a.id ? "bg-[var(--accent-soft)]/50" : ""}>
                <td><div className="font-semibold text-[var(--ink)]">{a.ticker}</div><div className="text-xs text-[var(--muted)]">{a.name}</div></td>
                <td><span className="pill">{kindLabel[a.kind]||a.kind}</span></td>
                <td className="text-right money">{a.quantity.toLocaleString("pt-BR",{maximumFractionDigits:8})}</td>
                <td className="text-right money text-[var(--muted)]">{brl(a.avgPrice)}</td>
                <td className="text-right money">{brl(a.currentPrice)}</td>
                <td className="text-right font-semibold money">{brl(val)}</td>
                <td className={`text-right font-semibold money ${res>=0?"text-emerald-500":"text-rose-500"}`}>{res>=0?"+":""}{brl(res)}<div className="text-[11px] font-normal">{pct.toFixed(1)}%</div></td>
                <td className="text-right text-xs">{a.targetPct ? <span title={Math.abs(drift)>3?`Desvio de ${drift.toFixed(1)} p.p.`:""} className={Math.abs(drift)>3?"text-amber-500 font-semibold":"text-[var(--muted)]"}>{a.targetPct}% <span className="block text-[10px]">atual {share.toFixed(1)}%</span></span> : "—"}</td>
                <td className="text-right whitespace-nowrap"><div className="inline-flex items-center gap-1"><a href={`/investments?edit=${a.id}`} title="Editar posição manualmente" className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-[var(--ink2)] hover:bg-[var(--card2)]"><Pencil size={14}/></a><form action={deleteAsset} className="inline"><input type="hidden" name="id" value={a.id}/><button title="Excluir ativo" className="px-2 py-1.5 rounded-lg text-xs text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"><Trash2 size={14}/></button></form></div></td>
              </tr>;
            })}
            {assets.length===0 && <tr><td colSpan={9} className="py-10 text-center text-[var(--muted)]">Nenhum ativo cadastrado. Adicione BTC ou uma ação B3 ao lado.</td></tr>}
            </tbody>
          </table>
          {assets.some(a=>a.targetPct && Math.abs((a.quantity*a.currentPrice/(current||1))*100 - a.targetPct) > 3) && (
            <div className="mt-3 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3 py-2 text-xs text-amber-500">Rebalanceamento: algum ativo está a mais de 3 p.p. da alocação-alvo.</div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] flex items-center justify-center"><Coins size={18}/></div><h2 className="font-semibold text-[var(--ink)]">Registrar movimentação</h2></div>
          <form action={addMovement} className="space-y-3">
            <div><label className="label">Ativo</label><select name="assetId" className="input" required><option value="">Selecione</option>{assets.map(a=><option key={a.id} value={a.id}>{a.ticker} — {a.name}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="label">Tipo</label><select name="type" className="input"><option value="BUY">Compra / Aporte</option><option value="SELL">Venda</option><option value="DIVIDEND">Provento / Dividendo</option></select></div><div><label className="label">Data</label><input name="date" type="date" className="input" defaultValue={new Date().toISOString().slice(0,10)} /></div></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="label">Quantidade</label><input name="quantity" type="number" step="any" className="input" /></div><div><label className="label">Preço unit.</label><input name="price" type="number" step="any" className="input" /></div></div>
            <div><label className="label">Valor total (só provento)</label><input name="total" type="number" step="any" className="input" /></div>
            <button className="btn-primary w-full justify-center" type="submit">Registrar</button>
          </form>
          <div className="mt-4 pt-4 border-t border-[var(--line)]"><div className="text-xs font-semibold text-[var(--ink)] mb-2 flex items-center gap-1.5"><Upload size={14}/> Importar movimentações (B3/corretora)</div><ImportInvestClient assets={assets.map(a=>({ ticker:a.ticker, id:a.id }))} /></div>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] flex items-center justify-center"><BarChart3 size={18}/></div><div><h2 className="font-semibold text-[var(--ink)]">Alocação</h2><p className="text-xs text-[var(--muted)]">Distribuição por classe</p></div></div>
          <div className="space-y-4">{byKind.map(([kind, val]) => { const pct = current>0 ? (val/current)*100 : 0; return <div key={kind}><div className="flex justify-between text-sm mb-1.5"><span className="text-[var(--ink2)]">{kindLabel[kind]||kind}</span><span className="text-[var(--muted)]"><span className="money">{brl(val)}</span> ({pct.toFixed(1)}%)</span></div><div className="h-2.5 bg-[var(--card2)] rounded-full overflow-hidden"><div className="h-full rounded-full" style={{width:`${pct}%`, background: kind==="CRYPTO"?"#f7931a":kind==="STOCK"?"#D7F120":kind==="FII"?"#38bdf8":"#a78bfa"}} /></div></div>; })}
            {byKind.length===0 && <div className="text-sm text-[var(--muted)] py-6 text-center">Sem alocação ainda.</div>}
          </div>
          <div className="mt-6 pt-4 border-t border-[var(--line)] text-sm flex justify-between"><span className="text-[var(--muted)]">Patrimônio total (caixa + investimentos)</span><span className="font-semibold money">{brl(totalWealth)}</span></div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between gap-2 mb-4"><div className="flex items-center gap-2"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] flex items-center justify-center"><CalendarClock size={18}/></div><div><h2 className="font-semibold text-[var(--ink)]">Aportes recorrentes</h2><p className="text-xs text-[var(--muted)]">Entram na projeção de saldo</p></div></div><form action={runAutoPlans}><button className="btn-ghost py-1.5 px-2.5 text-xs" type="submit">Executar mês</button></form></div>
          <div className="space-y-2 mb-4">{plans.map(p=><div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--card2)] px-3 py-2 text-sm"><div><div className="font-medium text-[var(--ink)]">{p.asset.ticker} • <span className="money">{brl(p.amount)}</span></div><div className="text-[11px] text-[var(--muted)]">dia {p.dayOfMonth} {p.active?"• ativo":"• pausado"}</div></div><div className="flex gap-1"><form action={toggleAutoPlan}><input type="hidden" name="id" value={p.id}/><button className="text-xs text-[var(--muted)] hover:text-[var(--ink)] px-1">{p.active?"pausar":"ativar"}</button></form><form action={deleteAutoPlan}><input type="hidden" name="id" value={p.id}/><button className="text-xs text-[var(--muted)] hover:text-rose-500"><Trash2 size={13}/></button></form></div></div>)}
            {plans.length===0 && <div className="text-xs text-[var(--muted)] py-2">Nenhum aporte automático.</div>}
          </div>
          <form action={addAutoPlan} className="space-y-2 border-t border-[var(--line)] pt-3">
            <div className="grid grid-cols-2 gap-2"><select name="assetId" className="input" required><option value="">Ativo</option>{assets.map(a=><option key={a.id} value={a.id}>{a.ticker}</option>)}</select><input name="amount" type="number" step="0.01" className="input" placeholder="Valor R$" required /></div>
            <div className="flex gap-2"><input name="dayOfMonth" type="number" min="1" max="28" defaultValue="5" className="input w-24" placeholder="Dia" /><button className="btn-primary flex-1 justify-center" type="submit">Adicionar aporte</button></div>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4"><TrendingUp size={18} className="text-[#8aa30d]"/><h2 className="font-semibold text-[var(--ink)]">Evolução patrimonial vs CDI</h2></div>
          <div className="flex items-end gap-2 h-40 px-2 border-b border-[var(--line)]">
            {snapshots.length ? snapshots.slice(-12).map(s => (
              <div key={s.id} className="flex-1 flex flex-col items-center justify-end h-full gap-1" title={`${new Date(s.date).toLocaleDateString("pt-BR")}: ${brl(s.totalValue)} | custo ${brl(s.totalInvested)}`}>
                <div className="w-full max-w-[28px] rounded-t-md bg-[var(--accent-soft)] border border-[#8aa30d]/40" style={{height:`${Math.max((s.totalValue/maxSnap)*100, 4)}%`}} />
                <div className="text-[10px] text-[var(--muted)]">{new Date(s.date).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}</div>
              </div>
            )) : <div className="text-sm text-[var(--muted)] mx-auto py-10">Sem histórico ainda — ele é salvo a cada atualização de cotação.</div>}
          </div>
          <div className="mt-3 text-xs text-[var(--muted)] flex justify-between flex-wrap gap-2"><span>Resultado acumulado: <span className={`money ${result>=0?"text-emerald-500":"text-rose-500"}`}>{brl(result)}</span></span><span>Equivalente CDI: <span className="money">{brl(cdiRef)}</span></span></div>
        </div>
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4"><Target size={18} className="text-[#8aa30d]"/><h2 className="font-semibold text-[var(--ink)]">Últimas movimentações</h2></div>
          <table className="table"><thead><tr><th>Data</th><th>Ativo</th><th>Tipo</th><th className="text-right">Qtd</th><th className="text-right">Preço</th><th className="text-right">Total</th></tr></thead><tbody>{movements.map(m=>(<tr key={m.id}>
            <td className="text-[var(--muted)] whitespace-nowrap">{new Date(m.date).toLocaleDateString("pt-BR")}</td>
            <td className="font-medium">{m.asset.ticker}</td>
            <td><span className="pill">{m.type==="BUY"?"Compra":m.type==="SELL"?"Venda":"Provento"}</span></td>
            <td className="text-right money">{m.quantity||"—"}</td>
            <td className="text-right money">{m.price?brl(m.price):"—"}</td>
            <td className={`text-right font-semibold money ${m.type==="DIVIDEND"?"text-emerald-500":""}`}>{brl(m.total)}</td>
          </tr>))}
          {movements.length===0 && <tr><td colSpan={6} className="py-8 text-center text-[var(--muted)]">Nenhuma movimentação registrada.</td></tr>}
          </tbody></table>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
        <div className="card p-5">
          <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><CalendarDays size={18} /></div>
              <div>
                <h2 className="font-semibold text-[var(--ink)]">Calendário de proventos</h2>
                <p className="text-xs text-[var(--muted)]">Total 12m: <span className="money text-emerald-500 font-semibold">{brl(divCal.total12m)}</span> • média <span className="money">{brl(divCal.avgMonthly)}</span>/mês</p>
              </div>
            </div>
          </div>
          {scheduledDividends.length > 0 && (
            <div className="mb-4 pb-4 border-b border-[var(--line)]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#8aa30d] dark:text-[#D7F120] mb-2">
                A receber ({scheduledDividends.length}) • {brl(scheduledDividends.reduce((s, d) => s + d.estimatedTotal, 0))}
              </div>
              <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                {scheduledDividends.map(sd => (
                  <form key={sd.id} action={confirmScheduledDividend} className="flex items-center justify-between gap-2 flex-wrap rounded-xl bg-[var(--card2)] px-3 py-2 text-xs">
                    <input type="hidden" name="id" value={sd.id} />
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--ink)]">{sd.ticker} <span className="pill text-[10px] ml-1">{sd.kind}</span></div>
                      <div className="text-[11px] text-[var(--muted)]">
                        Paga {new Date(sd.payDate).toLocaleDateString("pt-BR")}
                        {sd.exDate ? ` • com ${new Date(sd.exDate).toLocaleDateString("pt-BR")}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input name="total" type="number" step="0.01" defaultValue={sd.estimatedTotal.toFixed(2)} className="input !py-1 !px-2 w-24 text-right money text-xs" />
                      <button type="submit" className="btn-primary !py-1 !px-2.5 text-xs"><CheckCircle2 size={13} /> Recebido</button>
                    </div>
                  </form>
                ))}
              </div>
            </div>
          )}

          {divCal.months.length === 0 ? (
            <div className="text-sm text-[var(--muted)] py-6 text-center">Nenhum provento recebido ainda. Clique em “Atualizar proventos” ou lance manualmente.</div>
          ) : (
            <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
              {divCal.months.slice(0, 6).map(mo => (
                <div key={mo.month} className="rounded-xl bg-[var(--card2)] p-3">
                  <div className="flex items-center justify-between text-sm font-semibold mb-1.5">
                    <span className="capitalize text-[var(--ink)]">{monthLabel(mo.month)}</span>
                    <span className="text-emerald-500 money">+ {brl(mo.total)}</span>
                  </div>
                  <div className="space-y-1">
                    {mo.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs text-[var(--muted)]">
                        <span>{new Date(it.date).toLocaleDateString("pt-BR")} • <strong className="text-[var(--ink2)]">{it.ticker}</strong></span>
                        <span className="money">{brl(it.total)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {assets.length > 0 && (
            <details className="mt-4 pt-3 border-t border-[var(--line)] text-xs text-[var(--muted)]">
              <summary className="cursor-pointer select-none font-medium text-[var(--ink2)] hover:text-[var(--ink)]">+ Agendar provento futuro manualmente</summary>
              <form action={addScheduledDividend} className="mt-3 grid grid-cols-2 gap-2">
                <select name="assetId" className="input text-xs" required>
                  <option value="">Ativo</option>
                  {assets.map(a => <option key={a.id} value={a.id}>{a.ticker}</option>)}
                </select>
                <select name="kind" className="input text-xs" defaultValue="DIVIDEND">
                  <option value="DIVIDEND">Dividendo</option>
                  <option value="JCP">JCP</option>
                  <option value="RENDIMENTO">Rendimento FII</option>
                </select>
                <div><label className="label text-[11px]">Data pagamento</label><input name="payDate" type="date" className="input text-xs" required /></div>
                <div><label className="label text-[11px]">Data-com (opc.)</label><input name="exDate" type="date" className="input text-xs" /></div>
                <input name="estimatedTotal" type="number" step="0.01" min="0.01" className="input text-xs" placeholder="Valor estimado (R$)" required />
                <button type="submit" className="btn-primary justify-center !py-2 text-xs">Agendar</button>
              </form>
            </details>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><BarChart3 size={18} /></div>
            <div>
              <h2 className="font-semibold text-[var(--ink)]">De onde vem sua renda</h2>
              <p className="text-xs text-[var(--muted)]">Participação de cada ativo nos proventos recebidos</p>
            </div>
          </div>
          {incomeRuler.length === 0 ? (
            <div className="text-sm text-[var(--muted)] py-8 text-center">Sem proventos registrados para montar a régua.</div>
          ) : (
            <div className="space-y-3">
              {incomeRuler.slice(0, 8).map(r => (
                <div key={r.ticker}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-[var(--ink)]">{r.ticker} <span className="text-xs text-[var(--muted)] font-normal">{r.name}</span></span>
                    <span className="text-xs text-[var(--muted)]"><strong className="text-emerald-500 money">{brl(r.total)}</strong> ({r.pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--card2)] overflow-hidden">
                    <div className="h-full rounded-full bg-[#8aa30d] dark:bg-[#D7F120]" style={{ width: `${Math.min(100, r.pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SnowballSimulator initialValue={current} />

      <div className="card p-5 mb-6 overflow-auto">
        <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center"><Receipt size={18} /></div>
            <div>
              <h2 className="font-semibold text-[var(--ink)]">Impostos (DARF) & Resumo IRPF</h2>
              <p className="text-xs text-[var(--muted)]">Ações isentas ≤ R$ 20k/mês • Cripto isento ≤ R$ 35k/mês • FIIs 20% • ETFs 15% • compensação de prejuízo.</p>
            </div>
          </div>
          <span className={`pill ${taxes.totalDarfPending > 0 ? "text-amber-500" : "text-emerald-500"}`}>
            {taxes.totalDarfPending > 0 ? `DARF estimada: ${brl(taxes.totalDarfPending)}` : "Sem DARF estimada"}
          </span>
        </div>

        <table className="table mb-4">
          <thead><tr><th>Mês</th><th className="text-right">Vendas Ações</th><th className="text-right">Lucro isento</th><th className="text-right">Lucro tributável</th><th className="text-right">DARF est.</th><th>Status</th></tr></thead>
          <tbody>
            {taxes.rows.map(r => (
              <tr key={r.month}>
                <td className="font-medium capitalize">{monthLabel(r.month)}</td>
                <td className="text-right money text-[var(--muted)]">{brl(r.stockSales)}</td>
                <td className="text-right money text-emerald-500">{brl(r.exemptProfit)}</td>
                <td className="text-right money">{brl(r.taxableProfit)}</td>
                <td className={`text-right font-semibold money ${r.darfDue >= 10 ? "text-amber-500" : "text-[var(--muted)]"}`}>{brl(r.darfDue)}</td>
                <td><span className={`pill text-[11px] ${r.status === "DARF" ? "text-amber-500" : r.status === "PREJUIZO" ? "text-rose-500" : "text-emerald-500"}`}>{r.status === "DARF" ? "Emitir DARF" : r.status === "ABAIXO_MINIMO" ? "Acumular (<R$10)" : r.status === "PREJUIZO" ? "Prejuízo" : "Isento"}</span></td>
              </tr>
            ))}
            {taxes.rows.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-[var(--muted)]">Nenhuma venda registrada. As apurações de DARF aparecem automaticamente ao registrar vendas.</td></tr>}
          </tbody>
        </table>

        <details className="pt-3 border-t border-[var(--line)] text-xs text-[var(--muted)]">
          <summary className="cursor-pointer select-none font-medium text-[var(--ink2)] hover:text-[var(--ink)]">Ver posição consolidada para declaração de IRPF ({taxes.irpfPositions.length} ativos)</summary>
          <div className="mt-3 overflow-auto">
            <table className="table">
              <thead><tr><th>Ticker</th><th>Classe</th><th className="text-right">Quantidade</th><th className="text-right">Preço médio</th><th className="text-right">Custo total (IRPF)</th></tr></thead>
              <tbody>
                {taxes.irpfPositions.map(p => (
                  <tr key={p.ticker}>
                    <td className="font-semibold text-[var(--ink)]">{p.ticker} <span className="font-normal text-[var(--muted)]">— {p.name}</span></td>
                    <td><span className="pill">{kindLabel[p.kind] || p.kind}</span></td>
                    <td className="text-right money">{p.quantity.toLocaleString("pt-BR", { maximumFractionDigits: 8 })}</td>
                    <td className="text-right money">{brl(p.avgPrice)}</td>
                    <td className="text-right font-semibold money text-[var(--ink)]">{brl(p.totalCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px]">Estimativa educativa baseada nos lançamentos cadastrados. Confira sempre com as notas de corretagem antes de emitir DARF ou declarar o IR.</p>
        </details>
      </div>
    </AppShell>
  );
}
