import Link from "next/link";
import { LayoutDashboard, ArrowLeftRight, Wallet, Tags, PiggyBank, Repeat, Settings, LogOut, Target, Upload } from "lucide-react";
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
  return (
    <aside className="hidden md:flex w-64 shrink-0 border-r border-stone-200 bg-white min-h-screen p-4 flex-col">
      <div className="px-2 py-3 mb-4">
        <div className="text-xs font-semibold tracking-wide text-brand-700 uppercase">Kash</div>
        <div className="text-lg font-bold">Finanças pessoais</div>
        <div className="text-xs text-stone-500 mt-1">Linux-first • local</div>
      </div>
      <nav className="space-y-1 flex-1">
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <Link key={it.href} href={it.href} className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-stone-700 hover:bg-stone-100">
              <Icon size={18} className="text-stone-500" />
              {it.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t pt-4 mt-4 px-2 space-y-2">
        <div className="text-sm font-medium truncate">{userName}</div>
        <PrivacyToggle />
        <form action="/api/auth/logout" method="post">
          <button className="flex items-center gap-2 text-sm text-stone-500 hover:text-stone-800"><LogOut size={16}/> Sair</button>
        </form>
      </div>
    </aside>
  );
}
