import { Sidebar } from "./Sidebar";
export function AppShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex">
      <Sidebar userName={userName} />
      <main className="flex-1 p-6 md:p-8 overflow-auto">{children}</main>
    </div>
  );
}
