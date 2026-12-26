"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ArrowLeftRight, Wallet, PiggyBank, MoreHorizontal } from "lucide-react";

const items = [
  { href: "/dashboard", label: "Início", icon: LayoutDashboard },
  { href: "/transactions", label: "Transações", icon: ArrowLeftRight },
  { href: "/accounts", label: "Contas", icon: Wallet },
  { href: "/budgets", label: "Orçamento", icon: PiggyBank },
  { href: "/settings", label: "Mais", icon: MoreHorizontal },
];

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--line)] bg-[var(--card)]/95 backdrop-blur px-2 py-2">
      <div className="grid grid-cols-5 gap-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link key={href} href={href} className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] ${active ? "text-[var(--ink)] bg-[var(--accent-soft)] font-semibold" : "text-[var(--muted)]"}`}>
              <Icon size={18} className={active ? "text-[#a7bf18]" : ""} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
