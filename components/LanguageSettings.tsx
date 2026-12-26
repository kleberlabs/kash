"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import { LOCALES, normalizeLocale, type Locale } from "@/lib/i18n";

export function LanguageSettings({ initialLocale = "pt-BR" }: { initialLocale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const router = useRouter();

  useEffect(() => {
    const saved = localStorage.getItem("kash-lang");
    if (saved) setLocale(normalizeLocale(saved));
  }, []);

  function select(code: Locale) {
    setLocale(code);
    localStorage.setItem("kash-lang", code);
    document.cookie = `kash_lang=${encodeURIComponent(code)}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = code;
    router.refresh();
  }

  return (
    <div className="rounded-xl bg-[var(--card2)] p-4">
      <div className="flex items-center gap-2 text-sm font-medium text-[var(--ink)] mb-3">
        <Globe size={16} />
        Idioma / Language (10)
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {LOCALES.map(l => {
          const active = locale === l.code;
          return (
            <button
              key={l.code}
              type="button"
              onClick={() => select(l.code)}
              className={`px-3 py-2 rounded-xl border text-xs font-medium transition ${active ? "border-[var(--ink)] bg-[var(--card)] text-[var(--ink)]" : "border-[var(--line)] bg-[var(--card)]/60 text-[var(--muted)] hover:text-[var(--ink)]"}`}
            >
              {l.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
