"use client";
import { useState } from "react";
import { Paperclip, Upload, X, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

type Att = { id: string; filename: string; size: number; mime: string };

export function AttachmentControl({ transactionId, attachments }: { transactionId: string; attachments: Att[] }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const router = useRouter();

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    setBusy(true); setErr("");
    try {
      const fd = new FormData(); fd.append("transactionId", transactionId); fd.append("file", file);
      const res = await fetch("/api/attachments", { method: "POST", body: fd });
      const j = await res.json();
      if (!j.ok) setErr(j.error || "Falha ao anexar");
      else router.refresh();
    } catch { setErr("Erro ao anexar."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    setBusy(true);
    await fetch("/api/attachments", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    router.refresh(); setBusy(false);
  }
  return <div className="inline-block">
    <button onClick={()=>setOpen(!open)} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[var(--muted)] hover:bg-[var(--card2)]" title="Anexos locais">
      <Paperclip size={13} />{attachments.length > 0 ? <span className="font-semibold text-[#8aa30d] dark:text-[#D7F120]">{attachments.length}</span> : null}
    </button>
    {open && <div className="absolute z-40 mt-1 card p-3 shadow-soft min-w-[240px] text-left">
      <div className="text-xs font-semibold text-[var(--ink)] mb-2">Comprovante / nota fiscal</div>
      {attachments.map(a => <div key={a.id} className="flex items-center justify-between gap-2 text-xs py-1">
        <a href={`/api/attachments/${a.id}`} target="_blank" rel="noreferrer" className="truncate text-[#8aa30d] dark:text-[#D7F120] hover:underline max-w-[160px]">{a.filename}</a>
        <button onClick={()=>remove(a.id)} disabled={busy} className="text-[var(--muted)] hover:text-rose-500"><X size={13}/></button>
      </div>)}
      <label className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--card2)] text-xs cursor-pointer ${busy?"opacity-60":""}`}>
        {busy ? <Loader2 size={13} className="animate-spin"/> : <Upload size={13}/>} Anexar arquivo
        <input type="file" accept=".pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={upload} disabled={busy} />
      </label>
      {err && <div className="text-[11px] text-rose-500 mt-1">{err}</div>}
      <div className="text-[10px] text-[var(--muted)] mt-2">Salvo em <code>data/attachments/</code> (local)</div>
    </div>}
  </div>;
}
