"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Wallet, ArrowLeftRight, PieChart, Target, Repeat, BarChart3, Tags, CreditCard, Layers, CalendarClock, TrendingUp, Settings, ShieldCheck, Search, Menu, X, Sparkles, MoreHorizontal } from "lucide-react";
import { BrandMark } from "./BrandMark";
import { useState } from "react";

const groups = [
  { label: "Principal", items: [
    { href: "/dashboard", label: "Visão geral", icon: LayoutDashboard },
    { href: "/transactions", label: "Transações", icon: ArrowLeftRight },
    { href: "/accounts", label: "Contas", icon: Wallet },
    { href: "/cards", label: "Faturas", icon: CreditCard },
  ]},
  { label: "Planejamento", items: [
    { href: "/projection", label: "Projeção", icon: CalendarClock },
    { href: "/installments", label: "Parcelamentos", icon: Layers },
    { href: "/recurring", label: "Recorrentes", icon: Repeat },
    { href: "/budgets", label: "Orçamentos", icon: PieChart },
    { href: "/goals", label: "Metas", icon: Target },
  ]},
  { label: "Patrimônio & análise", items: [
    { href: "/investments", label: "Investimentos", icon: TrendingUp },
    { href: "/reports", label: "Relatórios", icon: BarChart3 },
    { href: "/categories", label: "Categorias & regras", icon: Tags },
  ]},
];

export function Sidebar({ userName }: { userName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const nav = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-5 py-5">
        <Link href="/dashboard" className="flex items-center gap-3" onClick={() => setOpen(false)}>
          <BrandMark />
          <span className="brand-title">Kash</span>
        </Link>
        <button className="md:hidden text-[var(--muted)]" onClick={() => setOpen(false)}><X size={20} /></button>
      </div>
      <nav className="flex-1 px-3 pb-4 overflow-y-auto">
        {groups.map(g => (
          <div key={g.label} className="mb-5">
            <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]/70">{g.label}</div>
            <div className="space-y-0.5">
              {g.items.map(it => {
                const active = pathname === it.href || pathname.startsWith(it.href + "/");
                const Icon = it.icon;
                return <Link key={it.href} href={it.href} onClick={() => setOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${active ? "bg-[var(--accent-soft)] text-[var(--ink)] border border-[#8aa30d]/20 dark:border-[#D7F120]/20" : "text-[var(--muted)] hover:bg-[var(--card2)] hover:text-[var(--ink)]"}`}>
                  <Icon size={18} className={active ? "text-[#8aa30d] dark:text-[#D7F120]" : ""} />
                  <span className="truncate">{it.label}</span>
                  {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#8aa30d] dark:bg-[#D7F120]" />}
                </Link>;
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="px-3 pb-5 border-t border-[var(--line)] pt-3 space-y-0.5">
        {[
          { href: "/privacy", label: "Privacidade", icon: ShieldCheck },
          { href: "/settings", label: "Configurações", icon: Settings },
        ].map(it => {
          const active = pathname === it.href;
          const Icon = it.icon;
          return <Link key={it.href} href={it.href} onClick={() => setOpen(false)} className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm ${active ? "bg-[var(--accent-soft)] text-[var(--ink)]" : "text-[var(--muted)] hover:bg-[var(--card2)]"}`}>
            <Icon size={17} /> {it.label}
          </Link>;
        })}
        <div className="px-3 pt-3 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center font-bold text-sm">{userName[0]?.toUpperCase() || "K"}</div>
          <div className="min-w-0"><div className="text-sm font-medium text-[var(--ink)] truncate">{userName}</div><div className="text-[11px] text-[var(--muted)]">Local • sem nuvem</div></div>
        </div>
      </div>
    </div>
  );
  return <>
    <aside className="hidden md:flex md:w-[246px] shrink-0 border-r border-[var(--line)] bg-[var(--card)]/60 backdrop-blur-sm sticky top-0 h-screen">{nav}</aside>
    <button onClick={()=>setOpen(true)} className="md:hidden fixed top-3 left-3 z-40 p-2 rounded-xl bg-[var(--card)] border border-[var(--line)] shadow-soft" aria-label="Abrir menu"><Menu size={20} /></button>
    {open && <div className="md:hidden fixed inset-0 z-50 bg-black/60" onClick={()=>setOpen(false)}><div className="w-[270px] h-full bg-[var(--card)]" onClick={e=>e.stopPropagation()}>{nav}</div></div>}
  </>;
}
