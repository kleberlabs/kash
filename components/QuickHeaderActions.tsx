"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Moon, Sun } from "lucide-react";

export function QuickHeaderActions() {
  const [dark, setDark] = useState(true);
  const [privacy, setPrivacy] = useState(false);

  useEffect(() => {
    const sync = () => {
      setDark(document.documentElement.classList.contains("dark"));
      setPrivacy(document.documentElement.dataset.privacy === "1");
    };
    sync();
    window.addEventListener("kash-ui-sync", sync);
    return () => window.removeEventListener("kash-ui-sync", sync);
  }, []);

  function toggleTheme() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("kash-theme", next ? "dark" : "light");
    } catch {}
    setDark(next);
    window.dispatchEvent(new CustomEvent("kash-ui-sync"));
  }

  function togglePrivacy() {
    const next = !privacy;
    document.documentElement.dataset.privacy = next ? "1" : "0";
    try {
      localStorage.setItem("kash-privacy", next ? "1" : "0");
    } catch {}
    setPrivacy(next);
    window.dispatchEvent(new CustomEvent("kash-ui-sync"));
  }

  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={togglePrivacy}
        title={privacy ? "Mostrar valores" : "Ocultar valores"}
        aria-label={privacy ? "Mostrar valores" : "Ocultar valores"}
        className={`p-1.5 rounded-lg border transition ${
          privacy
            ? "bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] border-[#8aa30d]/30 dark:border-[#D7F120]/30"
            : "border-transparent text-[var(--muted)] hover:bg-[var(--card2)] hover:text-[var(--ink)]"
        }`}
      >
        {privacy ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        title={dark ? "Modo claro" : "Modo escuro"}
        aria-label={dark ? "Modo claro" : "Modo escuro"}
        className="p-1.5 rounded-lg border border-transparent text-[var(--muted)] hover:bg-[var(--card2)] hover:text-[var(--ink)] transition"
      >
        {dark ? <Sun size={16} /> : <Moon size={16} />}
      </button>
    </div>
  );
}
