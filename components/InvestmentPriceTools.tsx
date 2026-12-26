"use client";
import { useState } from "react";
import { RefreshCw, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function UpdatePriceButton() {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  async function run() {
    setLoading(true); setMsg("");
    try {
      const q = await fetch("/api/investments/quote", { cache: "no-store" });
      const jq = await q.json();
      if (!jq.ok) throw new Error(jq.error || "Falha na cotação");
      const s = await fetch("/api/investments/price", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticker: "BTC", price: jq.price }) });
      const js = await s.json();
      setMsg(js.ok ? `BTC atualizado: R$ ${Number(jq.price).toLocaleString("pt-BR",{minimumFractionDigits:2})}` : (js.error || "Erro ao salvar"));
      router.refresh();
    } catch (e:any) { setMsg(e.message || "Erro ao atualizar BTC"); }
    finally { setLoading(false); }
  }
  return <div className="flex items-center gap-2">
    <button className="btn-ghost" onClick={run} disabled={loading}>{loading ? <Loader2 size={16} className="animate-spin"/> : <RefreshCw size={16}/>} Atualizar BTC</button>
    {msg && <span className="text-xs text-[var(--muted)]">{msg}</span>}
  </div>;
}
