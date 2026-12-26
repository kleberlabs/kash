"use client";
import { useState, useEffect } from "react";
import { Lock } from "lucide-react";

export function IdleSettings() {
  const [minutes, setMinutes] = useState("10");
  const [saved, setSaved] = useState("");
  useEffect(() => { setMinutes(localStorage.getItem("kash-idle-minutes") || "10"); }, []);
  function save() {
    localStorage.setItem("kash-idle-minutes", minutes);
    setSaved("Salvo neste navegador. Bloqueio aplica ao recarregar a página.");
  }
  return <div className="mt-4 pt-4 border-t border-[var(--line)]">
    <div className="text-sm font-medium mb-1 flex items-center gap-1.5"><Lock size={15} className="text-[#8aa30d] dark:text-[#D7F120]"/> Bloqueio por inatividade</div>
    <p className="text-xs text-[var(--muted)] mb-3">Após esse tempo sem usar o Kash, a sessão local é encerrada e a tela de login aparece.</p>
    <div className="flex items-center gap-2 flex-wrap">
      <input type="number" min="1" max="120" className="input w-28" value={minutes} onChange={e => setMinutes(e.target.value)} />
      <span className="text-sm text-[var(--muted)]">minutos (0 desativa)</span>
      <button className="btn-ghost" onClick={save}>Salvar</button>
    </div>
    {saved && <div className="text-xs text-emerald-500 mt-2">{saved}</div>}
  </div>;
}
