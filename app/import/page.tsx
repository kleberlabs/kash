import { requireUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "@/components/AppShell";
import { revalidatePath } from "next/cache";
import { calcSplits } from "@/lib/couple";

function parseCsv(text: string) {
  const lines = text.replace(/\r/g, "").split("\n").filter(l => l.trim());
  if (lines.length < 2) return [];
  const sep = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0].split(sep).map(h => h.trim().toLowerCase().replace(/"/g,""));
  return lines.slice(1).map(line => {
    const cols = line.split(sep).map(c => c.trim().replace(/^"|"$/g,""));
    const row: any = {};
    headers.forEach((h,i)=>row[h]=cols[i] ?? "");
    return row;
  });
}

async function importCsv(formData: FormData) {
  "use server";
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return;
  const file = formData.get("file") as File | null;
  if (!file || !file.size) return;
  const text = await file.text();
  const rows = parseCsv(text);
  const accounts = await prisma.account.findMany({ where: { householdId: hh.id } });
  const categories = await prisma.category.findMany({ where: { householdId: hh.id } });
  const members = await prisma.householdMember.findMany({ where: { householdId: hh.id }, include: { user: true } });
  for (const r of rows) {
    const amount = Math.abs(Number(String(r.valor || r.amount || "0").replace(/\./g,"").replace(",",".")));
    if (!amount) continue;
    const typeRaw = String(r.tipo || r.type || "EXPENSE").toUpperCase();
    const type = typeRaw.includes("RECE") || typeRaw.includes("INCOME") ? "INCOME" : typeRaw.includes("TRANSF") ? "TRANSFER" : "EXPENSE";
    const description = String(r.descricao || r.description || r.histórico || r.historico || "Importado").slice(0,120);
    const date = new Date(String(r.data || r.date || new Date().toISOString().slice(0,10)));
    const account = accounts.find(a => a.name.toLowerCase() === String(r.conta||r.account||"").toLowerCase()) || accounts[0];
    const category = categories.find(c => c.name.toLowerCase() === String(r.categoria||r.category||"").toLowerCase()) || null;
    const paidBy = members.find(m => m.user.name.toLowerCase() === String(r.quem_pagou||r.paid_by||"").toLowerCase())?.userId || user.id;
    const scope = String(r.escopo||r.scope||"SHARED").toUpperCase().includes("PESSOAL") || String(r.escopo||"").toUpperCase()==="PERSONAL" ? "PERSONAL" : "SHARED";
    const splitMode = "EQUAL";
    const tx = await prisma.transaction.create({ data: { householdId: hh.id, accountId: account.id, categoryId: type==="TRANSFER"?null:(category?.id||null), createdById: user.id, paidById: paidBy, type, scope: type==="TRANSFER"?"SHARED":scope, amount, description, date, splitMode } });
    if (type==="EXPENSE" && scope==="SHARED") {
      const splits = calcSplits({ mode: splitMode, amount, paidById: paidBy, memberIds: members.map(m=>m.userId) });
      await prisma.transactionSplit.createMany({ data: splits.map(s=>({ transactionId: tx.id, userId: s.userId, amount: s.amount, percent: (s as any).percent ?? null })) });
    }
  }
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/couple"); revalidatePath("/import");
}

export default async function ImportPage() {
  const user = await requireUser();
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return <div className="p-8">Rode o seed.</div>;
  const count = await prisma.transaction.count({ where: { householdId: hh.id } });
  return (
    <AppShell userName={user.name}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Importar / Exportar</h1>
        <p className="text-stone-500 text-sm">Importe CSV e faça backup do seu banco local.</p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="font-semibold mb-3">Importar CSV</h2>
          <p className="text-sm text-stone-500 mb-4">Formato aceito (cabeçalho): <code>data;tipo;descricao;valor;conta;categoria;escopo;quem_pagou</code>. Separador <code>;</code> ou <code>,</code>.</p>
          <form action={importCsv} className="space-y-3">
            <input type="file" name="file" accept=".csv,text/csv" className="input" required />
            <button className="btn-primary" type="submit">Importar</button>
          </form>
          <p className="text-xs text-stone-400 mt-3">Dica: exporte primeiro para ver o formato. Importação simples (sem anti-duplicidade automática ainda).</p>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold mb-3">Exportar / Backup</h2>
          <p className="text-sm text-stone-500 mb-4">Transações atuais: <strong>{count}</strong>.</p>
          <div className="flex gap-3 flex-wrap">
            <a className="btn-ghost" href="/api/export/transactions">Exportar transações (CSV)</a>
          </div>
          <div className="mt-6 p-4 bg-stone-50 rounded-xl text-sm text-stone-600">
            <div className="font-medium mb-1">Backup do banco (Linux)</div>
            <p>Seu banco local fica em <code>prisma/dev.db</code>. Para backup manual:</p>
            <pre className="mt-2 text-xs bg-white p-2 rounded border overflow-auto">cp ~/Área\ de\ trabalho/Kash/prisma/dev.db ~/Backups/kash-dev-$(date +%F).db</pre>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
