"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, ArrowLeftRight, Wallet, PiggyBank, MoreHorizontal, X, Tags, Repeat, Target, LineChart, Upload, Settings, FileBarChart2 } from "lucide-react";

const items = [
  { href: "/dashboard", label: "Início", icon: LayoutDashboard },
  { href: "/transactions", label: "Transações", icon: ArrowLeftRight },
  { href: "/accounts", label: "Contas", icon: Wallet },
  { href: "/budgets", label: "Orçamento", icon: PiggyBank },
];
const more = [
  { href: "/investments", label: "Investimentos", icon: LineChart },
  { href: "/recurring", label: "Recorrentes", icon: Repeat },
  { href: "/goals", label: "Metas", icon: Target },
  { href: "/categories", label: "Categorias", icon: Tags },
  { href: "/reports", label: "Relatórios", icon: FileBarChart2 },
  { href: "/import", label: "Importar/Exportar", icon: Upload },
  { href: "/settings", label: "Configurações", icon: Settings },
];

export function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <>
      {open && <div className="md:hidden fixed inset-0 z-40 bg-black/60" onClick={()=>setOpen(false)} />}
      {open && <div className="md:hidden fixed bottom-[74px] left-3 right-3 z-50 card p-4 shadow-soft">
        <div className="flex items-center justify-between mb-3"><span className="font-semibold text-[var(--ink)]">Mais seções</span><button onClick={()=>setOpen(false)} className="p-1 text-[var(--muted)]"><X size={18}/></button></div>
        <div className="grid grid-cols-2 gap-2">
          {more.map(({href,label,icon:Icon}) => <Link key={href} href={href} onClick={()=>setOpen(false)} className={`flex items-center gap-2 rounded-xl px-3 py-3 text-sm ${pathname===href?"bg-[var(--accent-soft)] text-[var(--ink)] font-semibold":"text-[var(--ink2)] bg-[var(--card2)]"}`}><Icon size={17}/>{label}</Link>)}
        </div>
      </div>}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--line)] bg-[var(--card)]/95 backdrop-blur px-2 py-2">
        <div className="grid grid-cols-5 gap-1">
          {items.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return <Link key={href} href={href} className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] ${active ? "text-[var(--ink)] bg-[var(--accent-soft)] font-semibold" : "text-[var(--muted)]"}`}><Icon size={18} className={active ? "text-[#a7bf18]" : ""}/>{label}</Link>;
          })}
          <button onClick={()=>setOpen(!open)} className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] ${open ? "text-[var(--ink)] bg-[var(--accent-soft)] font-semibold" : "text-[var(--muted)]"}`}><MoreHorizontal size={18}/>Mais</button>
        </div>
      </nav>
    </>
  );
}
