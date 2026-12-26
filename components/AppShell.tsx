import { Sidebar } from "./Sidebar";
import { MobileNav } from "./MobileNav";
import { BrandMark } from "./BrandMark";
import { QuickHeaderActions } from "./QuickHeaderActions";
import { CommandPalette } from "./CommandPalette";
import { IdleLock } from "./IdleLock";
import { PwaRegister } from "./PwaRegister";
import { getServerLocale } from "@/lib/i18nServer";
import { t } from "@/lib/i18n";

export function AppShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  const locale = getServerLocale();
  return (
    <div className="min-h-screen md:flex bg-transparent">
      <div className="md:hidden sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--card)]/90 backdrop-blur p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandMark className="w-9 h-9" />
          <div>
            <div className="text-[10px] font-semibold tracking-[0.16em] text-[var(--muted)] uppercase">Kash</div>
            <div className="font-bold text-[var(--ink)] leading-tight">{t(locale, "app.subtitle")}</div>
          </div>
        </div>
        <QuickHeaderActions />
      </div>
      <Sidebar userName={userName} locale={locale} />
      <CommandPalette />
      <IdleLock />
      <PwaRegister />
      <main className="flex-1 min-w-0 pb-24 md:pb-0">
        <div className="p-4 md:p-8 max-w-[1600px] mx-auto">{children}</div>
      </main>
      <MobileNav locale={locale} />
    </div>
  );
}
