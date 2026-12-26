"use client";
import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

export function DownloadsImport({ auto = true }: { auto?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  async function run(silent = false) {
    if (!silent) setBusy(true);
    try {
      const res = await fetch("/api/import/downloads", { method: "POST" });
      const j = await res.json();
      if (!silent) setMsg(j.imported ? `Importadas ${j.imported} transação(ões) de ${j.files} arquivo(s): ${j.notes?.join(", ")}` : `Nenhum arquivo novo em ~/Downloads (${j.note || "tudo já importado"}).`);
      if (j.imported > 0) router.refresh();
    } catch { if (!silent) setMsg("Falha ao verificar Downloads."); }
    finally { if (!silent) setBusy(false); }
  }
  useEffect(() => { if (auto) { const last = Number(localStorage.getItem("kash-downloads-at") || 0); if (Date.now() - last > 10 * 60_000) { localStorage.setItem("kash-downloads-at", String(Date.now())); run(true); } } }, [auto]);
  return <div className="mt-4 border-t border-[var(--line)] pt-4">
    <div className="text-sm font-medium text-[var(--ink)] mb-1">Importação automática de ~/Downloads</div>
    <p className="text-xs text-[var(--muted)] mb-3">Ao abrir esta tela, novos arquivos <code>.csv</code>, <code>.ofx</code> ou <code>.qfx</code> baixados são lidos localmente, com anti-duplicidade e regras de categoria. Arquivos já lidos não são reprocessados.</p>
    <button className="btn-ghost" onClick={() => run(false)} disabled={busy}><Download size={15}/> {busy ? <Loader2 size={14} className="animate-spin"/> : null} Verificar Downloads agora</button>
    {msg && <div className="text-xs text-[var(--muted)] mt-2">{msg}</div>}
  </div>;
}
