export type InvestAssetLite = {
  id: string;
  ticker: string;
  name: string;
  kind: string; // STOCK | FII | ETF | CRYPTO | FIXED
  quantity: number;
  avgPrice: number;
  currentPrice: number;
};

export type InvestMovementLite = {
  id: string;
  assetId: string;
  type: string; // BUY | SELL | DIVIDEND
  quantity: number;
  price: number;
  total: number;
  date: Date;
  asset: { ticker: string; name: string; kind: string; avgPrice: number };
};

export type MonthlyTaxRow = {
  month: string;
  stockSales: number;
  cryptoSales: number;
  taxableProfit: number;
  exemptProfit: number;
  darfDue: number;
  status: "ISENTO" | "DARF" | "PREJUIZO" | "ABAIXO_MINIMO";
  details: string[];
};

export function calcInvestmentTaxes(movements: InvestMovementLite[], assets: InvestAssetLite[]) {
  const sells = movements
    .filter(m => m.type === "SELL")
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const byMonth = new Map<string, InvestMovementLite[]>();
  for (const m of sells) {
    const d = new Date(m.date);
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const arr = byMonth.get(mk) || [];
    arr.push(m);
    byMonth.set(mk, arr);
  }

  const lossCarry: Record<string, number> = { STOCK: 0, FII: 0, ETF: 0, CRYPTO: 0 };
  const months = Array.from(byMonth.keys()).sort();
  const rows: MonthlyTaxRow[] = [];

  for (const month of months) {
    const list = byMonth.get(month)!;
    const salesByKind: Record<string, number> = { STOCK: 0, FII: 0, ETF: 0, CRYPTO: 0 };
    const profitByKind: Record<string, number> = { STOCK: 0, FII: 0, ETF: 0, CRYPTO: 0 };

    for (const m of list) {
      const k = ["STOCK", "FII", "ETF", "CRYPTO"].includes(m.asset.kind) ? m.asset.kind : "STOCK";
      const saleValue = m.total > 0 ? m.total : m.quantity * m.price;
      const costBasis = m.quantity * (m.asset.avgPrice || 0);
      salesByKind[k] += saleValue;
      profitByKind[k] += saleValue - costBasis;
    }

    let darfDue = 0;
    let taxableProfit = 0;
    let exemptProfit = 0;
    const details: string[] = [];

    // STOCK: isento até R$ 20.000/mês em vendas; acima disso 15% com compensação de prejuízo
    if (salesByKind.STOCK > 0) {
      const p = profitByKind.STOCK;
      if (p < 0) {
        lossCarry.STOCK += Math.abs(p);
        details.push(`Ações: prejuízo acumulado`);
      } else if (salesByKind.STOCK <= 20000) {
        exemptProfit += p;
        details.push(`Ações: vendas ≤ R$ 20k (isento)`);
      } else {
        const net = Math.max(0, p - lossCarry.STOCK);
        lossCarry.STOCK = Math.max(0, lossCarry.STOCK - p);
        taxableProfit += net;
        darfDue += net * 0.15;
        details.push(`Ações: 15% sobre lucro tributável`);
      }
    }

    // FII: 20% sem isenção, com compensação de prejuízo de FII
    if (salesByKind.FII > 0) {
      const p = profitByKind.FII;
      if (p < 0) {
        lossCarry.FII += Math.abs(p);
        details.push(`FIIs: prejuízo acumulado`);
      } else {
        const net = Math.max(0, p - lossCarry.FII);
        lossCarry.FII = Math.max(0, lossCarry.FII - p);
        taxableProfit += net;
        darfDue += net * 0.20;
        details.push(`FIIs: 20% sobre lucro líquido`);
      }
    }

    // ETF: 15% sem isenção, com compensação
    if (salesByKind.ETF > 0) {
      const p = profitByKind.ETF;
      if (p < 0) {
        lossCarry.ETF += Math.abs(p);
        details.push(`ETFs: prejuízo acumulado`);
      } else {
        const net = Math.max(0, p - lossCarry.ETF);
        lossCarry.ETF = Math.max(0, lossCarry.ETF - p);
        taxableProfit += net;
        darfDue += net * 0.15;
        details.push(`ETFs: 15% sobre lucro líquido`);
      }
    }

    // CRYPTO: isento até R$ 35.000/mês em vendas; acima disso 15%
    if (salesByKind.CRYPTO > 0) {
      const p = profitByKind.CRYPTO;
      if (p < 0) {
        lossCarry.CRYPTO += Math.abs(p);
        details.push(`Cripto: prejuízo`);
      } else if (salesByKind.CRYPTO <= 35000) {
        exemptProfit += p;
        details.push(`Cripto: vendas ≤ R$ 35k (isento)`);
      } else {
        taxableProfit += p;
        darfDue += p * 0.15;
        details.push(`Cripto: 15% sobre ganho`);
      }
    }

    darfDue = +darfDue.toFixed(2);
    const status: MonthlyTaxRow["status"] =
      darfDue >= 10
        ? "DARF"
        : darfDue > 0
        ? "ABAIXO_MINIMO"
        : taxableProfit <= 0 && exemptProfit <= 0
        ? "PREJUIZO"
        : "ISENTO";

    rows.push({
      month,
      stockSales: +salesByKind.STOCK.toFixed(2),
      cryptoSales: +salesByKind.CRYPTO.toFixed(2),
      taxableProfit: +taxableProfit.toFixed(2),
      exemptProfit: +exemptProfit.toFixed(2),
      darfDue,
      status,
      details,
    });
  }

  const irpfPositions = assets
    .filter(a => a.quantity > 0)
    .map(a => ({
      ticker: a.ticker,
      name: a.name,
      kind: a.kind,
      quantity: a.quantity,
      avgPrice: a.avgPrice,
      totalCost: +(a.quantity * a.avgPrice).toFixed(2),
    }))
    .sort((a, b) => b.totalCost - a.totalCost);

  return {
    rows: rows.reverse(),
    totalDarfPending: +rows.filter(r => r.status === "DARF").reduce((s, r) => s + r.darfDue, 0).toFixed(2),
    lossCarry,
    irpfPositions,
  };
}

export function buildDividendCalendar(movements: InvestMovementLite[]) {
  const divs = movements
    .filter(m => m.type === "DIVIDEND" && m.total > 0)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const byMonth = new Map<string, { month: string; total: number; items: { date: Date; ticker: string; total: number; notes?: string | null }[] }>();
  for (const d of divs) {
    const dt = new Date(d.date);
    const mk = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    const entry = byMonth.get(mk) || { month: mk, total: 0, items: [] };
    entry.total += d.total;
    entry.items.push({ date: dt, ticker: d.asset.ticker, total: d.total });
    byMonth.set(mk, entry);
  }

  const months = Array.from(byMonth.values()).sort((a, b) => b.month.localeCompare(a.month));
  const total12m = months.slice(0, 12).reduce((s, m) => s + m.total, 0);
  const avgMonthly = months.length > 0 ? total12m / Math.min(12, months.length) : 0;

  return { months, total12m: +total12m.toFixed(2), avgMonthly: +avgMonthly.toFixed(2) };
}

export function buildIncomeRuler(movements: InvestMovementLite[]) {
  const divs = movements.filter(m => m.type === "DIVIDEND" && m.total > 0);
  const byTicker = new Map<string, { ticker: string; name: string; total: number }>();
  for (const d of divs) {
    const cur = byTicker.get(d.asset.ticker) || { ticker: d.asset.ticker, name: d.asset.name, total: 0 };
    cur.total += d.total;
    byTicker.set(d.asset.ticker, cur);
  }
  const grandTotal = Array.from(byTicker.values()).reduce((s, x) => s + x.total, 0);
  return Array.from(byTicker.values())
    .sort((a, b) => b.total - a.total)
    .map(x => ({
      ...x,
      total: +x.total.toFixed(2),
      pct: grandTotal > 0 ? +((x.total / grandTotal) * 100).toFixed(1) : 0,
    }));
}

export type SnowballPoint = {
  years: number;
  finalValue: number;
  totalContributed: number;
  totalGain: number;
  monthlyPassiveIncome: number;
};

export function simulateSnowball(args: {
  initialAmount: number;
  monthlyContribution: number;
  annualYieldPct: number;
  annualGrowthPct: number;
  yearsList?: number[];
}): SnowballPoint[] {
  const yearsList = args.yearsList || [5, 10, 15, 20];
  const maxYears = Math.max(...yearsList, 1);
  const monthlyRate = Math.pow(1 + Math.max(0, args.annualYieldPct + args.annualGrowthPct) / 100, 1 / 12) - 1;
  const yieldRate = Math.max(0, args.annualYieldPct) / 100;

  let balance = Math.max(0, args.initialAmount);
  let contributed = Math.max(0, args.initialAmount);
  const byYear = new Map<number, SnowballPoint>();

  for (let m = 1; m <= maxYears * 12; m++) {
    balance = balance * (1 + monthlyRate) + Math.max(0, args.monthlyContribution);
    contributed += Math.max(0, args.monthlyContribution);
    if (m % 12 === 0) {
      const y = m / 12;
      if (yearsList.includes(y)) {
        byYear.set(y, {
          years: y,
          finalValue: +balance.toFixed(2),
          totalContributed: +contributed.toFixed(2),
          totalGain: +(balance - contributed).toFixed(2),
          monthlyPassiveIncome: +((balance * yieldRate) / 12).toFixed(2),
        });
      }
    }
  }

  return yearsList.map(y => byYear.get(y)!).filter(Boolean);
}
