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
        <div className="card p-5">
          <h2 className="font-semibold mb-4">Casa / perfil</h2>
          <div className="text-sm"><span className="text-[var(--muted)]">Nome:</span> <span className="font-medium">{hh?.name || "—"}</span></div>
          <div className="mt-4">
            <div className="text-sm text-[var(--muted)] mb-2">Membros</div>
            <ul className="space-y-2">{members.map(m => <li key={m.id} className="text-sm flex justify-between"><span>{m.user.name}</span><span className="text-[var(--muted)]">{m.user.email} • {m.role}</span></li>)}</ul>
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
            <pre className="text-xs bg-[var(--card)] p-2 rounded border overflow-auto">0 20 * * * /home/kleber/Área\ de\ trabalho/Kash/scripts/auto-backup.sh &gt;&gt; ~/Backups/kash/auto.log 2&gt;&amp;1</pre>
            <p className="text-xs text-[var(--muted)] mt-3 mb-2">Para receber <strong>alertas nativos no desktop Linux</strong> (vencimentos, dívidas e proventos do dia via <code>notify-send</code>) todo dia às 9h:</p>
            <pre className="text-xs bg-[var(--card)] p-2 rounded border overflow-auto">0 9 * * * /home/kleber/Área\ de\ trabalho/Kash/scripts/notificar-kash.sh</pre>
          </div>
          {backups.length > 0 && (
            <div>
              <div className="text-sm font-medium mb-2">Backups recentes</div>
              <ul className="text-xs text-[var(--muted)] space-y-1">{backups.map(b => <li key={b} className="font-mono">{b}</li>)}</ul>
            </div>
          )}
          <p className="text-xs text-[var(--muted)] mt-4">Dica (Carteirada/Finora): faça backup antes de importar lote grande. Para restaurar, feche o app e substitua o <code>dev.db</code> pelo backup.</p>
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
