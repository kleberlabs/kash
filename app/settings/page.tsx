import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { revalidatePath } from "next/cache";
import { hashPassword } from "@/lib/auth";
import { makeBackup, getDbPath } from "@/lib/backup";
import { RestoreBackup } from "@/components/RestoreBackup";
import { IdleSettings } from "@/components/IdleSettings";
import { EncryptedBackupTools } from "@/components/EncryptedBackupTools";
import { AppearanceSettings } from "@/components/AppearanceSettings";
import { LanguageSettings } from "@/components/LanguageSettings";
import { getServerLocale } from "@/lib/i18nServer";
import fs from "fs";
import os from "os";
import path from "path";

async function updateHouseholdName(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const name = String(formData.get("name") || "").trim();
  if (!name) return;
  await prisma.household.update({ where: { id: hh.id }, data: { name } });
  revalidatePath("/settings");
  revalidatePath("/couple");
}

async function renameMember(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const memberUserId = String(formData.get("memberUserId") || "");
  const name = String(formData.get("name") || "").trim();
  const role = String(formData.get("role") || "").trim();
  if (!memberUserId || !name) return;
  const membership = await prisma.householdMember.findFirst({ where: { householdId: hh.id, userId: memberUserId } });
  if (!membership) return;
  await prisma.user.update({ where: { id: memberUserId }, data: { name } });
  if (role && membership.role !== "ADMIN") {
    await prisma.householdMember.update({ where: { id: membership.id }, data: { role } });
  }
  revalidatePath("/settings");
  revalidatePath("/couple");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
}

async function addFamilyMember(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const name = String(formData.get("name") || "").trim();
  const role = String(formData.get("role") || "FAMILIAR").trim() || "FAMILIAR";
  if (!name) return;
  const slug = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "") || "membro";
  const email = `${slug}.${Date.now().toString(36)}@local`;
  const created = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash: await hashPassword("123456"),
      role: "MEMBER",
    },
  });
  await prisma.householdMember.create({
    data: { householdId: hh.id, userId: created.id, role },
  });
  revalidatePath("/settings");
  revalidatePath("/couple");
  revalidatePath("/transactions");
}

async function removeFamilyMember(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const membershipId = String(formData.get("membershipId") || "");
  if (!membershipId) return;
  const membership = await prisma.householdMember.findFirst({ where: { id: membershipId, householdId: hh.id } });
  if (!membership || membership.userId === user.id) return;
  await prisma.householdMember.delete({ where: { id: membership.id } });
  revalidatePath("/settings");
  revalidatePath("/couple");
  revalidatePath("/transactions");
}

async function updatePassword(formData: FormData) {
  "use server";
  const user = await requireUser();
  const password = String(formData.get("password")||"");
  if (password.length < 6) return;
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
  revalidatePath("/settings");
}

async function backupNow() {
  "use server";
  const user = await requireUser();
  if (!user) return;
  try { makeBackup(); } catch {}
  revalidatePath("/settings");
}

export default async function SettingsPage() {
  const user = await requireUser(); const hh = await getHouseholdForUser(user.id);
  const locale = getServerLocale();
  const members = hh ? await prisma.householdMember.findMany({ where: { householdId: hh.id }, include: { user: true } }) : [];
  const dbPath = getDbPath();
  const dbExists = fs.existsSync(dbPath);
  const dbSize = dbExists ? (fs.statSync(dbPath).size / 1024).toFixed(1) + " KB" : "—";
  const backupDir = path.join(os.homedir() || "~", "Backups", "kash");
  let backups: string[] = [];
  try { backups = fs.readdirSync(backupDir).filter(f=>f.endsWith('.db')).sort().reverse().slice(0,5); } catch {}

  return (
    <AppShell userName={user.name}>
      <div className="mb-6"><h1 className="text-2xl font-bold">Configurações</h1><p className="text-[var(--muted)] text-sm">Segurança local, backup automático e restauração.</p></div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div id="familia" className="card p-5">
          <h2 className="font-semibold mb-1">Casa &amp; Família</h2>
          <p className="text-xs text-[var(--muted)] mb-4">Renomeie o parceiro(a) ou adicione filhos, mãe, pai e outros membros da casa.</p>
          <form action={updateHouseholdName} className="flex gap-2 mb-5">
            <input name="name" defaultValue={hh?.name || "Minha Casa"} className="input flex-1" placeholder="Nome da casa" required />
            <button type="submit" className="btn-ghost whitespace-nowrap">Salvar casa</button>
          </form>

          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">Membros ({members.length})</div>
          <div className="space-y-2.5 mb-5">
            {members.map(m => (
              <div key={m.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-[var(--card2)] border border-[var(--line)] flex-wrap">
                <form action={renameMember} className="flex items-center gap-2 flex-1 min-w-[220px]">
                  <input type="hidden" name="memberUserId" value={m.userId} />
                  <input name="name" defaultValue={m.user.name} className="input !py-1.5 text-sm flex-1 min-w-[120px]" required />
                  {m.role === "ADMIN" ? (
                    <span className="pill text-[11px] whitespace-nowrap">Admin</span>
                  ) : (
                    <select name="role" defaultValue={m.role} className="input !py-1.5 text-xs w-auto">
                      <option value="MEMBER">Parceiro(a)</option>
                      <option value="FILHO">Filho(a)</option>
                      <option value="MAE">Mãe</option>
                      <option value="PAI">Pai</option>
                      <option value="FAMILIAR">Familiar</option>
                    </select>
                  )}
                  <button type="submit" className="btn-ghost !py-1.5 !px-2.5 text-xs whitespace-nowrap">Salvar</button>
                </form>
                {m.userId !== user.id && (
                  <form action={removeFamilyMember}>
                    <input type="hidden" name="membershipId" value={m.id} />
                    <button type="submit" className="px-2 py-1.5 rounded-lg text-xs text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-500">Remover</button>
                  </form>
                )}
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[var(--line)]">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">Adicionar membro</div>
            <form action={addFamilyMember} className="flex gap-2 flex-wrap">
              <input name="name" className="input flex-1 min-w-[140px]" placeholder="Ex.: Ana, Filho, Mãe..." required />
              <select name="role" defaultValue="FILHO" className="input w-auto">
                <option value="MEMBER">Parceiro(a)</option>
                <option value="FILHO">Filho(a)</option>
                <option value="MAE">Mãe</option>
                <option value="PAI">Pai</option>
                <option value="FAMILIAR">Familiar</option>
              </select>
              <button type="submit" className="btn-primary whitespace-nowrap">Adicionar</button>
            </form>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold mb-4">Trocar minha senha</h2>
          <form action={updatePassword} className="space-y-3">
            <div><label className="label">Nova senha (mín. 6)</label><input name="password" type="password" className="input" minLength={6} required /></div>
            <button className="btn-primary" type="submit">Atualizar senha</button>
          </form>
          <p className="text-xs text-[var(--muted)] mt-4">MVP: criação de usuários pelo seed/DB. Próxima fase: convite/gestão na tela.</p>
          <IdleSettings />
        </div>

        <div className="card p-5 xl:col-span-2">
          <h2 className="font-semibold mb-2">Backup / Exportação</h2>
          <p className="text-sm text-[var(--ink2)] mb-2">Local-first: seus dados ficam no seu computador.</p>
          <div className="text-sm text-[var(--muted)] mb-4 space-y-1">
            <div>Banco: <code className="text-xs">{dbPath}</code> ({dbSize})</div>
            <div>Pasta de backups: <code className="text-xs">{backupDir}</code></div>
          </div>
          <div className="flex gap-3 flex-wrap mb-4">
            <a className="btn-ghost" href="/api/backup/download">Baixar backup do banco (.db)</a>
            <a className="btn-ghost" href="/api/export/json">Exportar JSON completo</a>
            <a className="btn-ghost" href="/api/export/transactions">Exportar transações (CSV)</a>
            <form action={backupNow}><button className="btn-primary" type="submit">Criar backup agora</button></form>
            <RestoreBackup />
          </div>
          <EncryptedBackupTools />
          <div className="mt-4 p-4 bg-[var(--card2)] rounded-xl text-sm text-[var(--ink2)]">
            <div className="font-medium mb-1">Backup automático (Linux Mint)</div>
            <p className="text-xs text-[var(--muted)] mb-2">Agende o script <code>scripts/auto-backup.sh</code> (mantém os últimos 30 backups em <code>~/Backups/kash</code>). Ex.: <code>crontab -e</code> e adicione:</p>
            <pre className="text-xs bg-[var(--card)] p-2 rounded border overflow-auto">0 20 * * * /caminho/para/kash/scripts/auto-backup.sh &gt;&gt; ~/Backups/kash/auto.log 2&gt;&amp;1</pre>
            <p className="text-xs text-[var(--muted)] mt-3 mb-2">Para receber <strong>alertas nativos no desktop Linux</strong> (vencimentos, dívidas e proventos do dia via <code>notify-send</code>) todo dia às 9h:</p>
            <pre className="text-xs bg-[var(--card)] p-2 rounded border overflow-auto">0 9 * * * /caminho/para/kash/scripts/notificar-kash.sh</pre>
          </div>
          {backups.length > 0 && (
            <div>
              <div className="text-sm font-medium mb-2">Backups recentes</div>
              <ul className="text-xs text-[var(--muted)] space-y-1">{backups.map(b => <li key={b} className="font-mono">{b}</li>)}</ul>
            </div>
          )}
          <p className="text-xs text-[var(--muted)] mt-4">Dica: faça backup antes de importar um lote grande. Para restaurar, feche o app e substitua o <code>dev.db</code> pelo backup.</p>
        </div>

        <div className="card p-5 xl:col-span-2">
          <h2 className="font-semibold mb-3">Aparência, tema & idioma</h2>
          <div className="space-y-4">
            <AppearanceSettings />
            <LanguageSettings initialLocale={locale} />
          </div>
        </div>

        <div className="card p-5 xl:col-span-2">
          <h2 className="font-semibold mb-3">Acesso fora de casa (PWA + Tailscale)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[var(--ink2)]">
            <div className="rounded-xl bg-[var(--card2)] p-4">
              <div className="font-medium mb-1">Instalar no celular / desktop</div>
              <p className="text-xs text-[var(--muted)]">No Chrome/Chromium: <em>Instalar aplicativo</em> no menu do endereço. O Kash abre em tela cheia (PWA) e guarda apenas ícones/estáticos em cache — nenhum dado financeiro é cached offline.</p>
            </div>
            <div className="rounded-xl bg-[var(--card2)] p-4">
              <div className="font-medium mb-1">Tailscale (sem exponer à internet)</div>
              <p className="text-xs text-[var(--muted)]">Instale Tailscale no PC e no Poco F7, entre na mesma tailnet e rode <code>bash scripts/abrir-kash-rede.sh</code> (ou <code>npm run start:network</code>) para abrir em <code>http://&lt;ip-tailscale&gt;:3000</code>. Sem portas abertas, sem HTTPS público e sem nuvem de terceiros.</p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
