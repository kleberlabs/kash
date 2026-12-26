"use client";
import { useState } from "react";
import { Lock, Unlock, Loader2, ShieldCheck } from "lucide-react";

export function EncryptedBackupTools() {
  const [encPassword, setEncPassword] = useState("");
  const [encBusy, setEncBusy] = useState(false);
  const [encMsg, setEncMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [restorePassword, setRestorePassword] = useState("");
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleEncryptDownload(e: React.FormEvent) {
    e.preventDefault();
    if (encPassword.length < 6) {
      setEncMsg({ ok: false, text: "A senha precisa ter pelo menos 6 caracteres." });
      return;
    }
    setEncBusy(true);
    setEncMsg(null);
    try {
      const res = await fetch("/api/backup/encrypted", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: encPassword }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        setEncMsg({ ok: false, text: j?.error || "Erro ao gerar backup criptografado." });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disp = res.headers.get("Content-Disposition") || "";
      const match = disp.match(/filename="([^"]+)"/);
      a.download = match?.[1] || `kash-${new Date().toISOString().slice(0, 10)}.kash.enc`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setEncPassword("");
      setEncMsg({ ok: true, text: "Backup criptografado (.kash.enc) baixado com sucesso." });
    } catch {
      setEncMsg({ ok: false, text: "Erro de rede ao gerar backup criptografado." });
    } finally {
      setEncBusy(false);
    }
  }

  async function handleRestoreEncrypted(e: React.FormEvent) {
    e.preventDefault();
    if (!restoreFile || !restorePassword) {
      setRestoreMsg({ ok: false, text: "Selecione o arquivo .kash.enc e informe a senha." });
      return;
    }
    setRestoreBusy(true);
    setRestoreMsg(null);
    try {
      const form = new FormData();
      form.append("file", restoreFile);
      form.append("password", restorePassword);
      const res = await fetch("/api/backup/restore-encrypted", { method: "POST", body: form });
      const j = await res.json();
      if (j.ok) {
        setRestorePassword("");
        setRestoreFile(null);
        setRestoreMsg({ ok: true, text: j.message || "Backup restaurado." });
      } else {
        setRestoreMsg({ ok: false, text: j.error || "Falha ao restaurar backup." });
      }
    } catch {
      setRestoreMsg({ ok: false, text: "Erro ao enviar arquivo para restauração." });
    } finally {
      setRestoreBusy(false);
    }
  }

  return (
    <div className="mt-5 pt-5 border-t border-[var(--line)]">
      <div className="flex items-center gap-2 mb-3">
        <ShieldCheck size={17} className="text-[#8aa30d] dark:text-[#D7F120]" />
        <div>
          <div className="text-sm font-semibold text-[var(--ink)]">Backup criptografado (AES-256-GCM)</div>
          <div className="text-xs text-[var(--muted)]">Ideal para guardar uma cópia segura no Google Drive, Nextcloud ou pendrive.</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form onSubmit={handleEncryptDownload} className="rounded-xl bg-[var(--card2)] p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Gerar .kash.enc</div>
          <input
            type="password"
            className="input"
            placeholder="Senha (mín. 6 caracteres)"
            value={encPassword}
            onChange={e => setEncPassword(e.target.value)}
            minLength={6}
            required
          />
          <button type="submit" className="btn-primary w-full justify-center" disabled={encBusy}>
            {encBusy ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />}
            Baixar .kash.enc
          </button>
          {encMsg && (
            <div className={`text-xs ${encMsg.ok ? "text-emerald-500" : "text-rose-500"}`}>{encMsg.text}</div>
          )}
        </form>

        <form onSubmit={handleRestoreEncrypted} className="rounded-xl bg-[var(--card2)] p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Restaurar .kash.enc</div>
          <input
            type="file"
            accept=".enc,.kash.enc,application/octet-stream"
            className="input text-xs"
            onChange={e => setRestoreFile(e.target.files?.[0] || null)}
            required
          />
          <input
            type="password"
            className="input"
            placeholder="Senha usada na criptografia"
            value={restorePassword}
            onChange={e => setRestorePassword(e.target.value)}
            required
          />
          <button type="submit" className="btn-ghost w-full justify-center" disabled={restoreBusy}>
            {restoreBusy ? <Loader2 size={15} className="animate-spin" /> : <Unlock size={15} />}
            Restaurar .kash.enc
          </button>
          {restoreMsg && (
            <div className={`text-xs ${restoreMsg.ok ? "text-emerald-500" : "text-rose-500"}`}>{restoreMsg.text}</div>
          )}
        </form>
      </div>
    </div>
  );
}
