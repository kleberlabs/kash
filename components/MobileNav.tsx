"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ArrowLeftRight, CreditCard, PieChart, MoreHorizontal, TrendingUp, Wallet, CalendarClock, Users, HandCoins } from "lucide-react";
import { useState } from "react";
import { t, type Locale, type TranslationKey } from "@/lib/i18n";

const main: { href: string; labelKey: TranslationKey; icon: any }[] = [
  { href: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { href: "/transactions", labelKey: "nav.transactions", icon: ArrowLeftRight },
  { href: "/cards", labelKey: "nav.cards", icon: CreditCard },
  { href: "/investments", labelKey: "nav.investments", icon: TrendingUp },
];
const more: { href: string; labelKey: TranslationKey; icon: any }[] = [
  { href: "/accounts", labelKey: "nav.accounts", icon: Wallet },
  { href: "/projection", labelKey: "nav.projection", icon: CalendarClock },
  { href: "/budgets", labelKey: "nav.budgets", icon: PieChart },
  { href: "/recurring", labelKey: "nav.recurring", icon: CalendarClock },
  { href: "/installments", labelKey: "nav.installments", icon: CalendarClock },
  { href: "/debts", labelKey: "nav.debts", icon: HandCoins },
  { href: "/goals", labelKey: "nav.goals", icon: PieChart },
  { href: "/couple", labelKey: "nav.couple", icon: Users },
  { href: "/reports", labelKey: "nav.reports", icon: PieChart },
  { href: "/categories", labelKey: "nav.categories", icon: PieChart },
  { href: "/privacy", labelKey: "nav.privacy", icon: PieChart },
  { href: "/settings", labelKey: "nav.settings", icon: PieChart },
];

export function MobileNav({ locale = "pt-BR" }: { locale?: Locale }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return <>
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--card)]/95 backdrop-blur-md border-t border-[var(--line)] px-2 py-1.5 flex items-center justify-around">
      {main.map(it => { const active = pathname === it.href; const Icon = it.icon; return <Link key={it.href} href={it.href} className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[10px] font-medium ${active?"text-[#8aa30d] dark:text-[#D7F120]":"text-[var(--muted)]"}`}><Icon size={19}/>{t(locale, it.labelKey)}</Link>; })}
      <button onClick={()=>setOpen(!open)} className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl text-[10px] font-medium ${open?"text-[#8aa30d] dark:text-[#D7F120]":"text-[var(--muted)]"}`}><MoreHorizontal size={19}/>{t(locale, "nav.more")}</button>
    </nav>
    {open && <div className="md:hidden fixed inset-0 z-30 bg-black/50" onClick={()=>setOpen(false)} />}
    {open && <div className="md:hidden fixed bottom-16 inset-x-3 z-40 card p-3 shadow-soft grid grid-cols-2 gap-1.5">
      {more.map(it => <Link key={it.href} href={it.href} onClick={()=>setOpen(false)} className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-[var(--ink)] hover:bg-[var(--card2)]"><it.icon size={16} className="text-[#8aa30d] dark:text-[#D7F120]"/>{t(locale, it.labelKey)}</Link>)}
    </div>}
  </>;
}
