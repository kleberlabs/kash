type Quote = { price: number; source: string; at: string; delayMin: number };

const cache = new Map<string, { at: number; quote: Quote | null }>();
const TTL_MS = 60_000;
const UA = "Kash/1.0 (uso pessoal local)";

async function getJSON(url: string, timeout = 6000): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ctrl.signal, cache: "no-store", headers: { "User-Agent": UA } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchB3Quote(ticker: string): Promise<Quote | null> {
  const t = ticker.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!t) return null;
  const j = await getJSON(`https://cotacao.b3.com.br/mds/api/v1/instrumentQuotation/${encodeURIComponent(t)}`);
  const q = j?.Trad?.[0]?.scty?.SctyQtn;
  const price = Number(q?.curPrc);
  if (!price || price <= 0) return null;
  return { price, source: "B3 (atraso ~15 min)", at: String(j?.Msg?.dtTm || new Date().toISOString()), delayMin: 15 };
}

export async function fetchBtcQuote(): Promise<Quote | null> {
  try {
    const j = await getJSON("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl");
    const price = Number(j?.bitcoin?.brl);
    if (price > 0) return { price, source: "CoinGecko (ao vivo)", at: new Date().toISOString(), delayMin: 0 };
  } catch {}
  try {
    const j = await getJSON("https://api.binance.com/api/v3/ticker/price?symbol=BTCBRL");
    const price = Number(j?.price);
    if (price > 0) return { price, source: "Binance (ao vivo)", at: new Date().toISOString(), delayMin: 0 };
  } catch {}
  return null;
}

export async function fetchQuote(ticker: string, kind: string): Promise<Quote | null> {
  const key = `${kind}:${ticker.toUpperCase()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.quote;
  let quote: Quote | null = null;
  try {
    quote = ticker.toUpperCase() === "BTC" || kind === "CRYPTO" ? await fetchBtcQuote() : await fetchB3Quote(ticker);
  } catch { quote = null; }
  cache.set(key, { at: Date.now(), quote });
  return quote;
}

export async function fetchQuotes(assets: { ticker: string; kind: string }[]) {
  const entries = await Promise.all(assets.map(async a => [a.ticker, await fetchQuote(a.ticker, a.kind)] as const));
  const quotes: Record<string, Quote> = {};
  const failed: string[] = [];
  for (const [ticker, q] of entries) {
    if (q) quotes[ticker] = q;
    else failed.push(ticker);
  }
  return { quotes, failed, at: new Date().toISOString() };
}
