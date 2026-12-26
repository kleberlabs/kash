export type ParsedDividend = {
  ticker: string;
  kind: "DIVIDEND" | "JCP" | "RENDIMENTO";
  exDate: Date | null;
  payDate: Date;
  perShare: number;
  estimatedTotal: number;
  source: "BRAPI";
};

function normalizeKind(label?: string | null): "DIVIDEND" | "JCP" | "RENDIMENTO" {
  const s = String(label || "").toUpperCase();
  if (s.includes("JCP") || s.includes("JUROS")) return "JCP";
  if (s.includes("REND")) return "RENDIMENTO";
  return "DIVIDEND";
}

function parseIsoDay(raw?: string | null): Date | null {
  if (!raw) return null;
  const s = String(raw).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T12:00:00`);
  return isNaN(d.getTime()) ? null : d;
}

/** Extrai proventos recentes (últimos 30 dias) e futuros da resposta JSON da Brapi. */
export function parseBrapiDividends(
  json: any,
  ticker: string,
  quantity: number,
  ref = new Date()
): ParsedDividend[] {
  const cash = json?.results?.[0]?.dividendsData?.cashDividends;
  if (!Array.isArray(cash) || quantity <= 0) return [];
  const cutoff = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - 30);
  const out: ParsedDividend[] = [];

  for (const item of cash) {
    const payDate = parseIsoDay(item?.paymentDate);
    const exDate = parseIsoDay(item?.lastDatePrior);
    const rate = Number(item?.rate || 0);
    if (!payDate || payDate < cutoff || rate <= 0) continue;
    out.push({
      ticker: ticker.toUpperCase(),
      kind: normalizeKind(item?.label),
      exDate,
      payDate,
      perShare: rate,
      estimatedTotal: +(rate * quantity).toFixed(2),
      source: "BRAPI",
    });
  }

  return out;
}

export async function fetchDividendsForTicker(
  ticker: string,
  quantity: number,
  token?: string
): Promise<ParsedDividend[]> {
  const clean = ticker.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!clean || quantity <= 0) return [];
  const qs = token
    ? `dividends=true&token=${encodeURIComponent(token)}`
    : `dividends=true`;
  const url = `https://brapi.dev/api/quote/${encodeURIComponent(clean)}?${qs}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      headers: { "User-Agent": "Kash/0.3 (uso pessoal local)" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return parseBrapiDividends(json, clean, quantity);
  } finally {
    clearTimeout(timer);
  }
}
