"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ArrowLeftRight, Wallet, Tags, PiggyBank, Repeat, Settings, LogOut, Target, Upload, Landmark } from "lucide-react";
import { PrivacyToggle } from "./PrivacyToggle";

const items = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transações", icon: ArrowLeftRight },
  { href: "/accounts", label: "Contas", icon: Wallet },
  { href: "/categories", label: "Categorias", icon: Tags },
  { href: "/budgets", label: "Orçamento", icon: PiggyBank },
  { href: "/recurring", label: "Recorrentes", icon: Repeat },
  { href: "/goals", label: "Metas", icon: Target },
  { href: "/import", label: "Importar/Exportar", icon: Upload },
  { href: "/settings", label: "Configurações", icon: Settings },
];

export function Sidebar({ userName }: { userName: string }) {
  const pathname = usePathname();
  return (
    <aside className="hidden md:flex w-[260px] shrink-0 border-r border-[#dfe8e4] bg-white/90 backdrop-blur min-h-screen p-4 flex-col sticky top-0">
      <div className="px-3 py-4 mb-6 flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-soft">
          <Landmark size={20} />
        </div>
        <div>
          <div className="text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">Kash</div>
          <div className="text-base font-bold text-ink leading-tight">Finanças pessoais</div>
        </div>
      </div>

      <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-stone-400">Menu</div>
      <nav className="space-y-1 flex-1">
        {items.map((it) => {
          const Icon = it.icon;
          const active = pathname === it.href || pathname?.startsWith(it.href + "/");
          return (
            <Link key={it.href} href={it.href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${active ? "bg-brand-50 text-brand-700 font-semibold shadow-[inset_0_0_0_1px_rgba(24,168,111,0.12)]" : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"}`}>
              <Icon size={18} className={active ? "text-brand-600" : "text-stone-400"} />
              {it.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 mx-2 p-4 rounded-2xl bg-gradient-to-br from-brand-600 to-emerald-700 text-white shadow-soft">
        <div className="text-xs text-emerald-100">Modo local</div>
        <div className="text-sm font-semibold mt-1">Seus dados ficam neste PC</div>
        <div className="text-[11px] text-emerald-100 mt-1">Backup recomendado em Configurações.</div>
      </div>

      <div className="border-t border-stone-200 pt-4 mt-4 px-2 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-stone-100 flex items-center justify-center text-sm font-semibold text-stone-600">{userName.slice(0,1).toUpperCase()}</div>
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">{userName}</div>
            <div className="text-xs text-stone-400">Conta local</div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <PrivacyToggle />
          <form action="/api/auth/logout" method="post">
            <button className="inline-flex items-center gap-2 text-sm text-stone-500 hover:text-stone-800"><LogOut size={16}/> Sair</button>
          </form>
        </div>
      </div>
    </aside>
  );
}
