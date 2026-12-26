import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { ShieldCheck, Database, Lock, Radio, HardDriveDownload } from "lucide-react";

export default async function PrivacyPage() {
  const user = await requireUser();
  return (
    <AppShell userName={user.name}>
      <div className="mb-6">
        <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Privacidade</p>
        <h1 className="page-title">Seus dados ficam aqui</h1>
        <p className="page-sub">O Kash é local-first: sem conta na nuvem, sem Open Finance, sem IA externa e sem movimentação de dinheiro.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-3"><Database size={18} className="text-[#8aa30d] dark:text-[#D7F120]"/><h2 className="font-semibold text-[var(--ink)]">Onde vivem os dados</h2></div>
          <ul className="text-sm text-[var(--ink2)] space-y-2 list-disc pl-5">
            <li>Banco SQLite: <code>prisma/dev.db</code> (este computador).</li>
            <li>Comprovantes anexados: <code>data/attachments/</code> (nunca saem do PC).</li>
            <li>Backups: <code>~/Backups/kash</code>, agendáveis por <code>scripts/auto-backup.sh</code>.</li>
            <li>Sessão: cookie <code>kash_session</code> httpOnly + token no banco local; senha com bcrypt.</li>
          </ul>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-3"><Radio size={18} className="text-[#8aa30d] dark:text-[#D7F120]"/><h2 className="font-semibold text-[var(--ink)]">Únicas conexões externas</h2></div>
          <ul className="text-sm text-[var(--ink2)] space-y-2 list-disc pl-5">
            <li><strong>Cotações de ações B3</strong>: consulta pública <code>cotacao.b3.com.br</code> (~15 min de atraso), apenas leitura de preço por ticker.</li>
            <li><strong>Cotação do BTC</strong>: CoinGecko (fallback Binance), apenas preço em BRL.</li>
            <li>Nenhum saldo, transação, descrição ou anexo é enviado a essas fontes. Sem rastreadores, analytics ou telemetria.</li>
            <li>O service worker (PWA) guarda só ícones e arquivos estáticos — nunca dados financeiros offline.</li>
          </ul>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-3"><Lock size={18} className="text-[#8aa30d] dark:text-[#D7F120]"/><h2 className="font-semibold text-[var(--ink)]">Bloqueio e acesso remoto</h2></div>
          <p className="text-sm text-[var(--ink2)] mb-3">Bloqueio por inatividade configurável em Configurações (padrão 10 min). Para acessar do Poco F7 sem expor portas à internet, use Tailscale na mesma tailnet.</p>
          <p className="text-xs text-[var(--muted)]">Troque a senha padrão em Configurações e mantenha <code>APP_SECRET</code> privado no <code>.env</code> (fora do git).</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 mb-3"><ShieldCheck size={18} className="text-[#8aa30d] dark:text-[#D7F120]"/><h2 className="font-semibold text-[var(--ink)]">O que o Kash não faz</h2></div>
          <ul className="text-sm text-[var(--ink2)] space-y-2 list-disc pl-5">
            <li>Não conecta a bancos (Open Finance / PLAID) nem move dinheiro.</li>
            <li>Não envia dados para WhatsApp, e-mail ou modelos de IA em nuvem.</li>
            <li>A central de comando e os insights são regras locais em TypeScript.</li>
          </ul>
          <div className="mt-4 flex gap-2 flex-wrap"><a href="/settings" className="btn-ghost">Configurações</a><a href="/api/backup/download" className="btn-ghost"><HardDriveDownload size={14}/> Baixar backup</a></div>
        </div>
      </div>
    </AppShell>
  );
}
