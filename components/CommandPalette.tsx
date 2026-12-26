"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Search, X, ArrowRight, Plus, Sparkles } from "lucide-react";
import Link from "next/link";

type Item = { id: string; label: string; sub: string; href: string };
type Results = { transactions: Item[]; accounts: Item[]; categories: Item[]; assets: Item[] };
const empty: Results = { transactions: [], accounts: [], categories: [], assets: [] };

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Results>(empty);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(o => !o); return; }
      if (!typing && !e.ctrlKey && !e.metaKey && e.key === "/") { e.preventDefault(); setOpen(true); return; }
      if (!typing && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "n" && pathname !== "/login") {
        e.preventDefault(); router.push("/transactions"); return;
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, pathname]);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 20); }, [open]);
  useEffect(() => {
    if (!open || q.trim().length < 2) { setRes(empty); return; }
    let active = true;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`);
      const j = await r.json();
      if (active) setRes(j);
    }, 180);
    return () => { active = false; clearTimeout(t); };
  }, [q, open]);

  if (!open) return null;
  const total = res.transactions.length + res.accounts.length + res.categories.length + res.assets.length;
  const section = (title: string, items: Item[]) => items.length === 0 ? null : (
    <div className="mb-3"><div className="text-[10px] uppercase tracking-wider text-[var(--muted)] px-3 mb-1 font-semibold">{title}</div>
      {items.map(i => <Link key={title + i.id} href={i.href} onClick={() => setOpen(false)} className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-[var(--card2)] text-sm">
        <div className="min-w-0"><div className="font-medium text-[var(--ink)] truncate">{i.label}</div><div className="text-xs text-[var(--muted)] truncate">{i.sub}</div></div>
        <ArrowRight size={14} className="text-[var(--muted)] shrink-0" />
      </Link>)}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] bg-black/60 p-4" onClick={() => setOpen(false)}>
      <div className="w-full max-w-2xl card p-4 shadow-soft" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-[var(--line)] pb-3">
          <Search size={18} className="text-[#8aa30d] dark:text-[#D7F120]" />
          <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar transação, conta, categoria ou ativo..." className="flex-1 bg-transparent outline-none text-[var(--ink)] text-sm" />
          <button onClick={() => setOpen(false)} className="text-[var(--muted)]"><X size={16}/></button>
        </div>
        <div className="mt-3 max-h-[60vh] overflow-auto">
          {q.trim().length < 2 ? (
            <div className="text-sm text-[var(--muted)] px-3 py-4 space-y-2">
              <div>Digite ao menos 2 letras para buscar em todo o Kash (local).</div>
              <div className="flex gap-2 flex-wrap text-xs"><Link href="/transactions" onClick={()=>setOpen(false)} className="pill"><Plus size={12}/> N — nova transação</Link><Link href="/dashboard#command" onClick={()=>setOpen(false)} className="pill"><Sparkles size={12}/> Central de comando</Link><span className="pill">/ ou Ctrl+K — busca global</span></div>
            </div>
          ) : total === 0 ? <div className="text-sm text-[var(--muted)] px-3 py-6 text-center">Nenhum resultado para “{q}”.</div> : (
            <>
              {section("Transações", res.transactions)}
              {section("Contas", res.accounts)}
              {section("Categorias", res.categories)}
              {section("Investimentos", res.assets)}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
