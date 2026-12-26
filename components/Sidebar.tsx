"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ArrowLeftRight, Wallet, Tags, PiggyBank, Repeat, Settings, LogOut, Target, Upload, LineChart, FileBarChart2 } from "lucide-react";
import { PrivacyToggle } from "./PrivacyToggle";
import { ThemeToggle } from "./ThemeToggle";
import { BrandMark } from "./BrandMark";

const items = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transações", icon: ArrowLeftRight },
  { href: "/accounts", label: "Contas", icon: Wallet },
  { href: "/categories", label: "Categorias", icon: Tags },
  { href: "/budgets", label: "Orçamento", icon: PiggyBank },
  { href: "/recurring", label: "Recorrentes", icon: Repeat },
  { href: "/goals", label: "Metas", icon: Target },
  { href: "/investments", label: "Investimentos", icon: LineChart },
  { href: "/reports", label: "Relatórios", icon: FileBarChart2 },
  { href: "/import", label: "Importar/Exportar", icon: Upload },
  { href: "/settings", label: "Configurações", icon: Settings },
];

export function Sidebar({ userName }: { userName: string }) {
  const pathname = usePathname();
  return (
    <aside className="hidden md:flex w-[260px] shrink-0 border-r border-[var(--line)] bg-[var(--card)]/90 backdrop-blur min-h-screen p-4 flex-col sticky top-0">
      <div className="px-3 py-4 mb-6 flex items-center gap-3">
        <BrandMark className="w-10 h-10" />
        <div>
          <div className="text-[10px] font-semibold tracking-[0.18em] text-[var(--muted)] uppercase">Kash</div>
          <div className="font-bold text-[var(--ink)] leading-tight">Finanças pessoais</div>
        </div>
      </div>

      <nav className="space-y-1 flex-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link key={href} href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${active ? "bg-[var(--accent-soft)] text-[var(--ink)] font-semibold ring-1 ring-[rgba(215,241,32,0.25)]" : "text-[var(--muted)] hover:bg-[var(--card2)] hover:text-[var(--ink)]"}`}>
              <Icon size={18} className={active ? "text-[#a7bf18]" : ""} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[var(--line)] pt-4 mt-4 px-1 space-y-1">
        <div className="px-3 mb-2">
          <div className="text-sm font-medium text-[var(--ink)] truncate">{userName}</div>
          <div className="text-xs text-[var(--muted)]">uso local • Linux</div>
        </div>
        <PrivacyToggle />
        <ThemeToggle />
        <form action="/api/auth/logout" method="post">
          <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-[var(--muted)] hover:bg-rose-500/100/10 hover:text-rose-500 transition">
            <LogOut size={18} /> Sair
          </button>
        </form>
      </div>
    </aside>
  );
}
