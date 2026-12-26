"use client";
import { useEffect, useRef, useState } from "react";
import { Sparkles, Send, Loader2, Bot, CheckCircle2, Mic, MicOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { speechLocale, t, normalizeLocale, type Locale } from "@/lib/i18n";

export function QuickAddBar({ month }: { month?: string }) {
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{type:"ok"|"err"|"answer"; text:string} | null>(null);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [locale, setLocale] = useState<Locale>("pt-BR");
  const recRef = useRef<any>(null);
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      setVoiceSupported(Boolean(SR));
      const saved = localStorage.getItem("kash-lang");
      if (saved) setLocale(normalizeLocale(saved));
    }
    return () => {
      try { recRef.current?.stop?.(); } catch {}
    };
  }, []);

  function toggleVoice() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    if (listening) {
      try { recRef.current?.stop?.(); } catch {}
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = speechLocale(locale);
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    recRef.current = rec;
    rec.onstart = () => setListening(true);
    rec.onerror = () => {
      setListening(false);
      setMsg({ type: "err", text: "Não foi possível capturar o áudio. Verifique a permissão do microfone." });
    };
    rec.onend = () => setListening(false);
    rec.onresult = (ev: any) => {
      const transcript = ev?.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setValue(prev => (prev ? `${prev.trim()} ${transcript}` : transcript));
        setMsg({ type: "answer", text: "Transcrição pronta — confira e clique em Enviar." });
      }
    };
    rec.start();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const phrase = value.trim();
    if (!phrase) return;
    setLoading(true); setMsg(null);
    try {
      const res = await fetch("/api/command", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phrase, month }) });
      const data = await res.json();
      if (data.ok && data.mode === "created") {
        setMsg({ type: "ok", text: data.message });
        setValue("");
        router.refresh();
      } else if (data.ok && data.mode === "answer") {
        setMsg({ type: "answer", text: data.answer });
      } else {
        setMsg({ type: "err", text: data.error || "Não consegui entender." });
      }
    } catch {
      setMsg({ type: "err", text: "Erro ao processar." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div id="command" className="card p-4 md:p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{background:"var(--accent-soft)", color:"#8aa30d"}}><Sparkles size={16} /></div>
        <div>
          <div className="font-semibold text-[var(--ink)]">{t(locale, "cmd.title")}</div>
          <div className="text-xs text-[var(--muted)]">{t(locale, "cmd.subtitle")}</div>
        </div>
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <input value={value} onChange={e=>setValue(e.target.value)} className="input flex-1" placeholder={t(locale, "cmd.placeholder")} />
        {voiceSupported && (
          <button
            type="button"
            onClick={toggleVoice}
            className={`btn-ghost !px-3 ${listening ? "animate-pulse border-rose-500 text-rose-500" : ""}`}
            title={listening ? "Stop" : `Voice (${speechLocale(locale)})`}
            aria-label={listening ? "Stop" : "Voice"}
          >
            {listening ? <MicOff size={16} /> : <Mic size={16} />}
          </button>
        )}
        <button className="btn-primary !px-4" type="submit" disabled={loading}>
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          <span className="hidden sm:inline">{t(locale, "cmd.send")}</span>
        </button>
      </form>
      {msg && (
        <div className={`mt-3 text-sm rounded-xl px-3 py-2 border ${msg.type==="ok"?"text-emerald-500 bg-emerald-500/10 border-emerald-500/20":msg.type==="answer"?"text-[var(--ink2)] bg-[var(--card2)] border-[var(--line)]":"text-rose-500 bg-rose-500/10 border-rose-500/20"}`}>
          <div className="flex items-start gap-2">
            {msg.type==="ok" ? <CheckCircle2 size={16} className="mt-0.5 shrink-0"/> : msg.type==="answer" ? <Bot size={16} className="mt-0.5 shrink-0 text-[#8aa30d] dark:text-[#D7F120]"/> : null}
            <span className="whitespace-pre-line">{msg.text}</span>
          </div>
        </div>
      )}
    </div>
  );
}
