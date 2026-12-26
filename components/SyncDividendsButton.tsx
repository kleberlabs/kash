"use client";
import { useState } from "react";
import { CalendarSync, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function SyncDividendsButton() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();

  async function run() {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/investments/dividends/sync", { method: "POST" });
      const j = await res.json();
      if (!j.ok) {
        setMsg(j.error || "Erro ao sincronizar proventos.");
        return;
      }
      const failNote =
        j.failed?.length && !j.hasToken
          ? ` (${j.failed.length} ativo(s) exigem BRAPI_TOKEN gratuito no .env)`
          : j.failed?.length
          ? ` (${j.failed.length} indisponível(is))`
          : "";
      setMsg(`${j.synced} provento(s) atualizado(s)${failNote}.`);
      router.refresh();
    } catch {
      setMsg("Erro de rede ao consultar proventos.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex items-center gap-2 flex-wrap">
      <button type="button" onClick={run} disabled={busy} className="btn-ghost">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <CalendarSync size={15} />}
        Atualizar proventos
      </button>
      {msg && <span className="text-xs text-[var(--muted)]">{msg}</span>}
    </div>
  );
}
