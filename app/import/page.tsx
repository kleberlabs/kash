import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import ImportCsvClient from "@/components/ImportCsvClient";
import { DownloadsImport } from "@/components/DownloadsImport";

export default async function ImportPage() {
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return <div className="p-8">Rode o seed.</div>;
  const count = await prisma.transaction.count({ where: { householdId: hh.id } });
  return (
    <AppShell userName={user.name}>
      <div className="mb-6">
        <p className="text-sm font-medium text-[#8aa30d] dark:text-[#D7F120] mb-1">Dados</p>
        <h1 className="page-title">Importar / Exportar</h1>
        <p className="page-sub">Importe CSV ou OFX (extrato bancário) com prévia e anti-duplicidade. Faça backup do seu banco local.</p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-3">Importar CSV ou OFX (com prévia)</h2>
          <p className="text-sm text-[var(--muted)] mb-4">CSV: <code>data;tipo;descricao;valor;conta;categoria</code> (<code>;</code> ou <code>,</code>). OFX/QFX: exporte o extrato do banco e selecione o arquivo — o sistema lê data, descrição e valor, marca possíveis duplicadas e permite revisar antes de confirmar.</p>
          <ImportCsvClient />
          <DownloadsImport />
        </div>
        <div className="card p-5">
          <h2 className="font-semibold mb-3">Exportar / Backup</h2>
          <p className="text-sm text-[var(--muted)] mb-4">Transações atuais: <strong className="money">{count}</strong>.</p>
          <div className="flex gap-3 flex-wrap">
            <a className="btn-ghost" href="/api/export/transactions">Exportar transações (CSV)</a>
            <a className="btn-ghost" href="/api/backup/download">Baixar backup do banco (.db)</a>
          </div>
          <div className="mt-6 p-4 bg-[var(--card2)] rounded-xl text-sm text-[var(--ink2)]">
            <div className="font-medium mb-1">Backup local (recomendado)</div>
            <p>Antes de importar lote grande, faça backup. O banco local fica em <code>prisma/dev.db</code>.</p>
            <pre className="mt-2 text-xs bg-[var(--card)] p-2 rounded border overflow-auto">cp ~/Área\ de\ trabalho/Kash/prisma/dev.db ~/Backups/kash-dev-$(date +%F).db</pre>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
