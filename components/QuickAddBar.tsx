"use client";
import { useState } from "react";
import { Sparkles, Send, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function QuickAddBar() {
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{type:"ok"|"err"; text:string} | null>(null);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const phrase = value.trim();
    if (!phrase) return;
    setLoading(true); setMsg(null);
    try {
      const res = await fetch("/api/quick-add", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phrase }) });
      const data = await res.json();
      if (data.ok) {
        setMsg({ type: "ok", text: `Lançado: ${data.parsed.description} • R$ ${Number(data.parsed.amount).toFixed(2)}` });
        setValue("");
        router.refresh();
      } else {
        setMsg({ type: "err", text: data.error || "Não consegui entender." });
      }
    } catch {
      setMsg({ type: "err", text: "Erro ao lançar." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card p-4 md:p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{background:"var(--accent-soft)", color:"#8aa30d"}}><Sparkles size={16} /></div>
        <div>
          <div className="font-semibold text-[var(--ink)]">Lançamento rápido</div>
          <div className="text-xs text-[var(--muted)]">Digite como você fala: “mercado 85,90 cartão” • “salário 3500” • “uber 24 ontem”</div>
        </div>
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <input value={value} onChange={e=>setValue(e.target.value)} className="input flex-1" placeholder="Ex.: almoço 32,90 pix" />
        <button className="btn-primary !px-4" type="submit" disabled={loading}>
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          <span className="hidden sm:inline">Lançar</span>
        </button>
      </form>
      {msg && <div className={`mt-3 text-sm ${msg.type==="ok"?"text-emerald-500":"text-rose-500"}`}>{msg.text}</div>}
    </div>
  );
}
