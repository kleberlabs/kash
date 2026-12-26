"use client";
import { useEffect, useState } from "react";
import { Moon, Sun, Palette } from "lucide-react";

const ACCENTS = [
  { key: "lime", label: "Lima", color: "#D7F120" },
  { key: "emerald", label: "Esmeralda", color: "#10b981" },
  { key: "sky", label: "Céu", color: "#0ea5e9" },
  { key: "violet", label: "Violeta", color: "#8b5cf6" },
  { key: "amber", label: "Âmbar", color: "#f59e0b" },
  { key: "rose", label: "Rosa", color: "#f43f5e" },
];

export function AppearanceSettings() {
  const [dark, setDark] = useState(true);
  const [accent, setAccent] = useState("lime");

  useEffect(() => {
    const savedTheme = localStorage.getItem("kash-theme");
    const isDark = savedTheme ? savedTheme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);

    const savedAccent = localStorage.getItem("kash-accent") || "lime";
    setAccent(savedAccent);
    document.documentElement.dataset.accent = savedAccent;
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("kash-theme", next ? "dark" : "light");
  }

  function pickAccent(key: string) {
    setAccent(key);
    document.documentElement.dataset.accent = key;
    localStorage.setItem("kash-accent", key);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap rounded-xl bg-[var(--card2)] p-4">
        <div>
          <div className="text-sm font-medium text-[var(--ink)]">Tema</div>
          <div className="text-xs text-[var(--muted)]">{dark ? "Modo escuro ativo" : "Modo claro ativo"}</div>
        </div>
        <button type="button" onClick={toggleTheme} className="btn-ghost">
          {dark ? <Sun size={16} /> : <Moon size={16} />}
          {dark ? "Mudar para claro" : "Mudar para escuro"}
        </button>
      </div>

      <div className="rounded-xl bg-[var(--card2)] p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-[var(--ink)] mb-3">
          <Palette size={16} />
          Paleta de destaque
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {ACCENTS.map(a => {
            const active = accent === a.key;
            return (
              <button
                key={a.key}
                type="button"
                onClick={() => pickAccent(a.key)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition ${active ? "border-[var(--ink)] bg-[var(--card)] text-[var(--ink)]" : "border-[var(--line)] bg-[var(--card)]/60 text-[var(--muted)] hover:text-[var(--ink)]"}`}
              >
                <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: a.color }} />
                {a.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
