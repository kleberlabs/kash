import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { brl } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { Plus, Trash2, TrendingUp, Coins, BarChart3, RefreshCw } from "lucide-react";
import { UpdatePriceButton } from "@/components/InvestmentPriceTools";

async function createAsset(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  const ticker = String(formData.get("ticker")||"").trim().toUpperCase();
  if (!ticker) return;
  const quantity = Number(String(formData.get("quantity")||"0").replace(",", "."));
  const avgPrice = Number(String(formData.get("avgPrice")||"0").replace(",", "."));
  const currentPrice = Number(String(formData.get("currentPrice")||avgPrice).replace(",", "."));
  await prisma.investmentAsset.upsert({
    where: { householdId_ticker: { householdId: hh.id, ticker } },
    update: { name: String(formData.get("name")||ticker), kind: String(formData.get("kind")||"STOCK"), quantity, avgPrice, currentPrice },
    create: { householdId: hh.id, ticker, name: String(formData.get("name")||ticker), kind: String(formData.get("kind")||"STOCK"), quantity, avgPrice, currentPrice },
  });
  revalidatePath("/investments"); revalidatePath("/dashboard");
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
  revalidatePath("/investments"); revalidatePath("/dashboard");
}

async function deleteAsset(formData: FormData) {
  "use server";
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return;
  await prisma.investmentAsset.deleteMany({ where: { id: String(formData.get("id")), householdId: hh.id } });
  revalidatePath("/investments");
}

const kindLabel: Record<string,string> = { CRYPTO:"Cripto", STOCK:"Ação B3", FII:"FII", ETF:"ETF", FIXED:"Renda fixa" };

export default async function InvestmentsPage() {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id); if (!hh) return <div className="p-8">Rode o seed.</div>;
  const [assets, movements, accounts, txs] = await Promise.all([
    prisma.investmentAsset.findMany({ where: { householdId: hh.id }, orderBy: [{ kind: "asc" }, { ticker: "asc" }] }),
    prisma.investmentMovement.findMany({ where: { householdId: hh.id }, include: { asset: true }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 20 }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true } }),
    prisma.transaction.findMany({ where: { householdId: hh.id } }),
  ]);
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

  return (
    <AppShell userName={user.name}>
      <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
        <div>
          <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Patrimônio</p>
          <h1 className="page-title">Investimentos</h1>
          <p className="page-sub">BTC, ações B3, FIIs e ETFs — controle local de posições, aportes e proventos.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <UpdatePriceButton />
          <a href="/api/export/transactions" className="btn-ghost">Exportar</a>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Valor atual da carteira</div><div className="text-2xl font-bold mt-2 money text-[var(--ink)]">{brl(current)}</div><div className="text-xs text-[var(--muted)] mt-2">{assets.length} ativos</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Total investido (custo)</div><div className="text-2xl font-bold mt-2 money text-[var(--ink2)]">{brl(invested)}</div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Resultado</div><div className={`text-2xl font-bold mt-2 money ${result>=0?"text-emerald-500":"text-rose-500"}`}>{result>=0?"+ ":""}{brl(result)} <span className="text-sm">({invested>0?((result/invested)*100).toFixed(1):"0"}%)</span></div></div>
        <div className="kpi"><div className="text-sm text-[var(--muted)]">Proventos / Patrimônio</div><div className="text-2xl font-bold mt-2 money text-emerald-500">{brl(divTotal)}</div><div className="text-xs text-[var(--muted)] mt-2">Caixa + carteira: <span className="money">{brl(totalWealth)}</span></div></div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-6 mb-6">
        <div className="card p-5 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{background:"var(--accent-soft)", color:"#8aa30d"}}><Plus size={18}/></div>
            <div><h2 className="font-semibold text-[var(--ink)]">Novo ativo</h2><p className="text-xs text-[var(--muted)]">BTC, PETR4, VALE3, IVVB11...</p></div>
          </div>
          <form action={createAsset} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Ticker</label><input name="ticker" className="input uppercase" placeholder="BTC / PETR4" required /></div>
              <div><label className="label">Classe</label><select name="kind" className="input"><option value="CRYPTO">Cripto (BTC)</option><option value="STOCK">Ação B3</option><option value="FII">FII</option><option value="ETF">ETF</option><option value="FIXED">Renda fixa</option></select></div>
            </div>
            <div><label className="label">Nome</label><input name="name" className="input" placeholder="Ex.: Bitcoin, Petrobras PN" /></div>
            <div className="grid grid-cols-3 gap-3">
              <div><label className="label">Qtd</label><input name="quantity" type="number" step="any" className="input" defaultValue="0" /></div>
              <div><label className="label">Preço médio</label><input name="avgPrice" type="number" step="any" className="input" defaultValue="0" /></div>
              <div><label className="label">Preço atual</label><input name="currentPrice" type="number" step="any" className="input" placeholder="igual médio" /></div>
            </div>
            <button className="btn-primary w-full justify-center" type="submit">Salvar ativo</button>
          </form>
          <p className="text-[11px] text-[var(--muted)] mt-3">Preço do BTC pode ser atualizado pelo botão “Atualizar BTC” (CoinGecko). Ações B3: atualize o preço manualmente ou por movimentação.</p>
        </div>

        <div className="card p-5 overflow-auto">
          <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
            <div><h2 className="font-semibold text-[var(--ink)]">Posições</h2><p className="text-xs text-[var(--muted)] mt-0.5">Quantidade, preço médio e resultado por ativo</p></div>
          </div>
          <table className="table">
            <thead><tr><th>Ativo</th><th>Classe</th><th className="text-right">Qtd</th><th className="text-right">Preço médio</th><th className="text-right">Preço atual</th><th className="text-right">Valor atual</th><th className="text-right">Resultado</th><th className="text-right">Ações</th></tr></thead>
            <tbody>{assets.map(a => {
              const val = a.quantity * a.currentPrice; const cost = a.quantity * a.avgPrice; const res = val - cost; const pct = cost>0?(res/cost)*100:0;
              return <tr key={a.id}>
                <td><div className="font-semibold text-[var(--ink)]">{a.ticker}</div><div className="text-xs text-[var(--muted)]">{a.name}</div></td>
                <td><span className="pill">{kindLabel[a.kind]||a.kind}</span></td>
                <td className="text-right money">{a.quantity.toLocaleString("pt-BR",{maximumFractionDigits:8})}</td>
                <td className="text-right money text-[var(--muted)]">{brl(a.avgPrice)}</td>
                <td className="text-right money">{brl(a.currentPrice)}</td>
                <td className="text-right font-semibold money">{brl(val)}</td>
                <td className={`text-right font-semibold money ${res>=0?"text-emerald-500":"text-rose-500"}`}>{res>=0?"+":""}{brl(res)}<div className="text-[11px] font-normal">{pct.toFixed(1)}%</div></td>
                <td className="text-right whitespace-nowrap">
                  <form action={deleteAsset} className="inline"><input type="hidden" name="id" value={a.id}/><button className="px-2 py-1.5 rounded-lg text-xs text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500"><Trash2 size={14}/></button></form>
                </td>
              </tr>;
            })}
            {assets.length===0 && <tr><td colSpan={8} className="py-10 text-center text-[var(--muted)]">Nenhum ativo cadastrado. Adicione BTC ou uma ação B3 ao lado.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] flex items-center justify-center"><Coins size={18}/></div><h2 className="font-semibold text-[var(--ink)]">Registrar movimentação</h2></div>
          <form action={addMovement} className="space-y-3">
            <div><label className="label">Ativo</label><select name="assetId" className="input" required><option value="">Selecione</option>{assets.map(a=><option key={a.id} value={a.id}>{a.ticker} — {a.name}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Tipo</label><select name="type" className="input"><option value="BUY">Compra / Aporte</option><option value="SELL">Venda</option><option value="DIVIDEND">Provento / Dividendo</option></select></div>
              <div><label className="label">Data</label><input name="date" type="date" className="input" defaultValue={new Date().toISOString().slice(0,10)} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Quantidade</label><input name="quantity" type="number" step="any" className="input" /></div>
              <div><label className="label">Preço unit.</label><input name="price" type="number" step="any" className="input" /></div>
            </div>
            <div><label className="label">Valor total (só provento)</label><input name="total" type="number" step="any" className="input" /></div>
            <button className="btn-primary w-full justify-center" type="submit">Registrar</button>
          </form>
          <p className="text-[11px] text-[var(--muted)] mt-3">Compra/venda atualizam quantidade, preço médio e preço atual automaticamente.</p>
        </div>

        <div className="card p-5 xl:col-span-2">
          <div className="flex items-center gap-2 mb-4"><div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] flex items-center justify-center"><BarChart3 size={18}/></div><div><h2 className="font-semibold text-[var(--ink)]">Alocação</h2><p className="text-xs text-[var(--muted)]">Distribuição da carteira por classe</p></div></div>
          <div className="space-y-4">
            {byKind.map(([kind, val]) => {
              const pct = current>0 ? (val/current)*100 : 0;
              return <div key={kind}>
                <div className="flex justify-between text-sm mb-1.5"><span className="text-[var(--ink2)]">{kindLabel[kind]||kind}</span><span className="text-[var(--muted)]"><span className="money">{brl(val)}</span> ({pct.toFixed(1)}%)</span></div>
                <div className="h-2.5 bg-[var(--card2)] rounded-full overflow-hidden"><div className="h-full rounded-full" style={{width:`${pct}%`, background: kind==="CRYPTO"?"#f7931a":kind==="STOCK"?"#D7F120":kind==="FII"?"#38bdf8":"#a78bfa"}} /></div>
              </div>;
            })}
            {byKind.length===0 && <div className="text-sm text-[var(--muted)] py-6 text-center">Sem alocação ainda.</div>}
          </div>
          <div className="mt-6 pt-4 border-t border-[var(--line)] text-sm flex justify-between"><span className="text-[var(--muted)]">Patrimônio total (caixa + investimentos)</span><span className="font-semibold money">{brl(totalWealth)}</span></div>
        </div>
      </div>

      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4"><TrendingUp size={18} className="text-[#8aa30d]"/><h2 className="font-semibold text-[var(--ink)]">Últimas movimentações</h2></div>
        <table className="table">
          <thead><tr><th>Data</th><th>Ativo</th><th>Tipo</th><th className="text-right">Qtd</th><th className="text-right">Preço</th><th className="text-right">Total</th></tr></thead>
          <tbody>{movements.map(m=>(<tr key={m.id}>
            <td className="text-[var(--muted)] whitespace-nowrap">{new Date(m.date).toLocaleDateString("pt-BR")}</td>
            <td className="font-medium">{m.asset.ticker}</td>
            <td><span className="pill">{m.type==="BUY"?"Compra":m.type==="SELL"?"Venda":"Provento"}</span></td>
            <td className="text-right money">{m.quantity||"—"}</td>
            <td className="text-right money">{m.price?brl(m.price):"—"}</td>
            <td className={`text-right font-semibold money ${m.type==="DIVIDEND"?"text-emerald-500":""}`}>{brl(m.total)}</td>
          </tr>))}
          {movements.length===0 && <tr><td colSpan={6} className="py-8 text-center text-[var(--muted)]">Nenhuma movimentação registrada.</td></tr>}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
