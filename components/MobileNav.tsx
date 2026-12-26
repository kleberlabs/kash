"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ArrowLeftRight, Wallet, Target, MoreHorizontal } from "lucide-react";

const items = [
  { href: "/dashboard", label: "Início", icon: LayoutDashboard },
  { href: "/transactions", label: "Lançar", icon: ArrowLeftRight },
  { href: "/accounts", label: "Contas", icon: Wallet },
  { href: "/goals", label: "Metas", icon: Target },
  { href: "/settings", label: "Mais", icon: MoreHorizontal },
];

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-[#dfe8e4] px-2 pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5 gap-1 py-2">
        {items.map((it) => {
          const Icon = it.icon;
          const active = pathname === it.href || pathname?.startsWith(it.href + "/");
          return (
            <Link key={it.href} href={it.href} className={`flex flex-col items-center gap-1 py-2 rounded-xl text-[11px] ${active ? "text-brand-700 font-semibold bg-brand-50" : "text-stone-500"}`}>
              <Icon size={18} />
              <span>{it.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
