"use client";
import { useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

type Row = { date: string; ticker: string; type: string; quantity: string; price: string; total: string; notes: string };

export function ImportInvestClient({ assets }: { assets: { ticker: string; id: string }[] }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();

  function parse(text: string) {
    const lines = text.replace(/\r/g, "").split("\n").filter(l => l.trim());
    const out: Row[] = [];
    for (const line of lines) {
      const p = line.split(/[;,]/).map(s => s.trim());
      if (p.length < 4) continue;
      if (/^(data|date)/i.test(p[0])) continue;
      // data;ticker;tipo;quantidade;preco;total  OR  data;ticker;tipo;valor
      const known = assets.map(a => a.ticker.toUpperCase());
      const tickerIdx = p.findIndex(s => known.includes(s.toUpperCase()));
      if (tickerIdx === -1) continue;
      const date = p[0];
      const ticker = p[tickerIdx].toUpperCase();
      const rest = p.filter((_, i) => i !== tickerIdx && i !== 0);
      const typeRaw = (rest.find(s => /buy|sell|divid|compra|venda|provent/i.test(s)) || "BUY").toUpperCase();
      const type = /SELL|VEND/.test(typeRaw) ? "SELL" : /DIVID|PROVENT/.test(typeRaw) ? "DIVIDEND" : "BUY";
      const nums = rest.filter(s => !/buy|sell|divid|compra|venda|provent/i.test(s)).map(s => Number(s.replace(/\./g,"").replace(",",".")) || 0);
      out.push({ date, ticker, type, quantity: String(nums[0] || 0), price: String(nums[1] || 0), total: String(type === "DIVIDEND" ? (nums[2] || nums[0]) : (nums[2] || 0)), notes: "Importado CSV" });
    }
    setRows(out); setMsg(out.length ? `${out.length} linha(s) reconhecida(s).` : "Nenhuma linha reconhecida (use: data;ticker;tipo;quantidade;preco;total).");
  }

  async function confirm() {
    setBusy(true); setMsg("");
    try {
      const res = await fetch("/api/investments/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows }) });
      const j = await res.json();
      setMsg(`Importado: ${j.created} • duplicadas: ${j.duplicates} • ignoradas: ${j.skipped}`);
      if (j.created > 0) { setRows([]); router.refresh(); }
    } catch { setMsg("Erro ao importar."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-2">
    <label className={`btn-ghost cursor-pointer w-full justify-center ${busy?"opacity-60":""}`}><Upload size={14}/> Escolher CSV
      <input type="file" accept=".csv,.txt,text/csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) f.text().then(parse); }} />
    </label>
    <div className="text-[10px] text-[var(--muted)]">Formato: <code>data;ticker;tipo;quantidade;preco;total</code></div>
    {rows.length > 0 && <div className="flex items-center gap-2"><button className="btn-primary py-1.5 px-3 text-xs" onClick={confirm} disabled={busy}>{busy?<Loader2 size={13} className="animate-spin"/>:null} Confirmar {rows.length}</button><button onClick={()=>setRows([])} className="text-xs text-[var(--muted)]">Cancelar</button></div>}
    {msg && <div className="text-xs text-[var(--muted)]">{msg}</div>}
  </div>;
}
