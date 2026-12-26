"use client";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PrivacyToggle() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const v = localStorage.getItem("kash_privacy") === "1";
    setHidden(v);
    document.documentElement.dataset.privacy = v ? "1" : "0";
  }, []);
  function toggle() {
    const next = !hidden;
    setHidden(next);
    localStorage.setItem("kash_privacy", next ? "1" : "0");
    document.documentElement.dataset.privacy = next ? "1" : "0";
  }
  return (
    <button onClick={toggle} className="flex items-center gap-2 text-sm text-[var(--muted)] hover:text-[var(--ink)]" title={hidden?"Mostrar valores":"Ocultar valores"}>
      {hidden ? <EyeOff size={16}/> : <Eye size={16}/>} {hidden ? "Mostrar valores" : "Ocultar valores"}
    </button>
  );
}
