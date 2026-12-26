"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ArrowLeftRight, CreditCard, PieChart, MoreHorizontal, TrendingUp, Wallet, CalendarClock } from "lucide-react";
import { useState } from "react";

const main = [
  { href: "/dashboard", label: "Início", icon: LayoutDashboard },
  { href: "/transactions", label: "Lançar", icon: ArrowLeftRight },
  { href: "/cards", label: "Faturas", icon: CreditCard },
  { href: "/investments", label: "Carteira", icon: TrendingUp },
];
const more = [
  { href: "/accounts", label: "Contas", icon: Wallet },
  { href: "/projection", label: "Projeção", icon: CalendarClock },
  { href: "/budgets", label: "Orçamentos", icon: PieChart },
  { href: "/recurring", label: "Recorrentes", icon: CalendarClock },
  { href: "/installments", label: "Parcelamentos", icon: CalendarClock },
  { href: "/goals", label: "Metas", icon: PieChart },
  { href: "/reports", label: "Relatórios", icon: PieChart },
  { href: "/categories", label: "Categorias & regras", icon: PieChart },
  { href: "/privacy", label: "Privacidade", icon: PieChart },
  { href: "/settings", label: "Configurações", icon: PieChart },
];

export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return <>
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--card)]/95 backdrop-blur-md border-t border-[var(--line)] px-2 py-1.5 flex items-center justify-around">
      {main.map(it => { const active = pathname === it.href; const Icon = it.icon; return <Link key={it.href} href={it.href} className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[10px] font-medium ${active?"text-[#8aa30d] dark:text-[#D7F120]":"text-[var(--muted)]"}`}><Icon size={19}/>{it.label}</Link>; })}
      <button onClick={()=>setOpen(!open)} className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[10px] font-medium ${open?"text-[#8aa30d] dark:text-[#D7F120]":"text-[var(--muted)]"}`}><MoreHorizontal size={19}/>Mais</button>
    </nav>
    {open && <div className="md:hidden fixed inset-0 z-30 bg-black/50" onClick={()=>setOpen(false)} />}
    {open && <div className="md:hidden fixed bottom-16 inset-x-3 z-40 card p-3 shadow-soft grid grid-cols-2 gap-1.5">
      {more.map(it => <Link key={it.href} href={it.href} onClick={()=>setOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-[var(--ink)] hover:bg-[var(--card2)]"><it.icon size={16} className="text-[#8aa30d] dark:text-[#D7F120]"/>{it.label}</Link>)}
    </div>}
  </>;
}
