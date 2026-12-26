import { Sidebar } from "./Sidebar";
import { MobileNav } from "./MobileNav";

export function AppShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen md:flex">
      <div className="md:hidden sticky top-0 z-20 border-b border-[#dfe8e4] bg-white/90 backdrop-blur p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand-600 text-white flex items-center justify-center font-bold text-sm">K</div>
          <div>
            <div className="text-[10px] font-semibold tracking-[0.16em] text-brand-700 uppercase">Kash</div>
            <div className="font-bold text-ink leading-tight">Finanças pessoais</div>
          </div>
        </div>
        <div className="text-xs text-stone-500">local-first</div>
      </div>
      <Sidebar userName={userName} />
      <main className="flex-1 min-w-0 pb-24 md:pb-0">
        <div className="p-4 md:p-8 max-w-[1600px] mx-auto">{children}</div>
      </main>
      <MobileNav />
    </div>
  );
}
