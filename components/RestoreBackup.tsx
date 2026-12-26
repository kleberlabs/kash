"use client";
import { useState } from "react";
import { Upload, Loader2 } from "lucide-react";

export function RestoreBackup() {
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    if (!confirm("Restaurar este backup substitui os dados atuais (uma cópia do estado atual será mantida). Continuar?")) return;
    setLoading(true); setMsg("");
    try {
      const fd = new FormData(); fd.append("file", file);
      const res = await fetch("/api/backup/restore", { method: "POST", body: fd });
      const data = await res.json();
      setMsg(data.ok ? data.message : (data.error || "Falha ao restaurar"));
      if (data.ok) setTimeout(()=>location.reload(), 1200);
    } catch { setMsg("Erro ao restaurar."); }
    finally { setLoading(false); }
  }
  return <div className="space-y-2">
    <label className={`btn-ghost cursor-pointer ${loading?"opacity-60":""}`}>
      {loading ? <Loader2 size={16} className="animate-spin"/> : <Upload size={16}/>}
      Restaurar backup (.db)
      <input type="file" accept=".db,application/x-sqlite3" className="hidden" onChange={onChange} disabled={loading} />
    </label>
    {msg && <div className="text-xs text-[var(--muted)]">{msg}</div>}
  </div>;
}
