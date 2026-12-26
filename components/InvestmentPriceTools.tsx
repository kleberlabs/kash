"use client";
import { useEffect, useState } from "react";
import { RefreshCw, Loader2, Radio } from "lucide-react";
import { useRouter } from "next/navigation";

export function UpdatePriceButton({ auto = true }: { auto?: boolean }) {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();

  async function run(silent = false) {
    if (!silent) setLoading(true);
    if (!silent) setMsg("");
    try {
      const res = await fetch("/api/investments/refresh", { method: "POST", cache: "no-store" });
      const j = await res.json();
      if (!j.ok) throw new Error("Falha ao atualizar");
      const parts = Object.keys(j.quotes || {});
      setMsg(j.updated > 0
        ? `Cotações atualizadas: ${j.updated} ativo(s)${parts.length ? ` (${parts.join(", ")})` : ""}${j.failed?.length ? ` • sem cotação: ${j.failed.join(", ")}` : ""}`
        : "Sem cotações novas agora (fora do pregão ou sem internet).");
      if (j.updated > 0) router.refresh();
    } catch {
      if (!silent) setMsg("Não foi possível consultar cotações agora (sem internet ou fonte indisponível).");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    if (!auto) return;
    const last = Number(localStorage.getItem("kash-quotes-at") || 0);
    if (Date.now() - last > 5 * 60_000) {
      localStorage.setItem("kash-quotes-at", String(Date.now()));
      run(true);
    }
    const timer = setInterval(() => {
      const now = new Date();
      const b3Minutes = now.getHours() * 60 + now.getMinutes();
      const weekday = now.getDay() >= 1 && now.getDay() <= 5;
      if (weekday && b3Minutes >= 9 * 60 + 45 && b3Minutes <= 18 * 60 + 30) run(true);
    }, 60_000);
    return () => clearInterval(timer);
  }, [auto]);

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <button className="btn-ghost" onClick={() => run(false)} disabled={loading}>
        {loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
        Atualizar cotações
      </button>
      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]" title="B3 (~15 min de atraso) e BTC (CoinGecko/Binance ao vivo)">
        <Radio size={12} className="text-emerald-500" /> auto
      </span>
      {msg && <span className="text-xs text-[var(--muted)]">{msg}</span>}
    </div>
  );
}
