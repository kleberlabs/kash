import { Sidebar } from "./Sidebar";
export function AppShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen md:flex">
      <div className="md:hidden border-b bg-white p-4 flex items-center justify-between">
        <div>
          <div className="text-xs font-semibold tracking-wide text-brand-700 uppercase">Kash</div>
          <div className="font-bold">Finanças pessoais</div>
        </div>
        <div className="text-xs text-stone-500">Menu no desktop (fase PWA depois)</div>
      </div>
      <Sidebar userName={userName} />
      <main className="flex-1 p-4 md:p-8 overflow-auto">{children}</main>
    </div>
  );
}
