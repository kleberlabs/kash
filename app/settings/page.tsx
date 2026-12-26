import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { revalidatePath } from "next/cache";
import { hashPassword } from "@/lib/auth";

async function updatePassword(formData: FormData) {
  "use server";
  const user = await requireUser();
  const password = String(formData.get("password")||"");
  if (password.length < 6) return;
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
  revalidatePath("/settings");
}

export default async function SettingsPage() {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id);
  const members = hh ? await prisma.householdMember.findMany({ where: { householdId: hh.id }, include: { user: true } }) : [];
  return (
    <AppShell userName={user.name}>
      <div className="mb-6"><h1 className="text-2xl font-bold">Configurações</h1><p className="text-stone-500 text-sm">Casa, usuários e segurança local.</p></div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Household</h2>
          <div className="text-sm"><span className="text-stone-500">Nome:</span> <span className="font-medium">{hh?.name || "—"}</span></div>
          <div className="mt-4">
            <div className="text-sm text-stone-500 mb-2">Membros</div>
            <ul className="space-y-2">{members.map(m => <li key={m.id} className="text-sm flex justify-between"><span>{m.user.name}</span><span className="text-stone-400">{m.user.email} • {m.role}</span></li>)}</ul>
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Trocar minha senha</h2>
          <form action={updatePassword} className="space-y-3">
            <div><label className="label">Nova senha (mín. 6)</label><input name="password" type="password" className="input" minLength={6} required /></div>
            <button className="btn-primary" type="submit">Atualizar senha</button>
          </form>
          <p className="text-xs text-stone-400 mt-4">MVP: criação de usuários pelo seed/DB. Próxima fase: convite/gestão na tela.</p>
        </div>
        <div className="card p-5 xl:col-span-2">
          <h2 className="font-semibold mb-2">Backup / Exportação</h2>
          <p className="text-sm text-stone-600 mb-4">Local-first: seu banco está em <code>prisma/dev.db</code> (dev) ou no volume Docker. Faça cópia regular.</p>
          <div className="flex gap-3 flex-wrap">
            <a className="btn-ghost" href="/api/export/transactions">Exportar transações (CSV)</a>
          </div>
          <p className="text-xs text-stone-400 mt-4">Importação CSV/OFX: próxima iteração (estrutura já prevista em <code>lib/import</code>).</p>
        </div>
      </div>
    </AppShell>
  );
}
