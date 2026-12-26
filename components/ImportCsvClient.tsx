"use client";
import { useState } from "react";

type Row = { data: string; tipo: string; descricao: string; valor: string; conta: string; categoria: string; duplicada?: boolean };

export default function ImportCsvClient() {
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  function parse(text: string): Row[] {
    if (text.includes("<OFX")) {
      const blocks = text.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) || [];
      return blocks.map(b => {
        const tag = (name: string) => (b.match(new RegExp(`<${name}>([^<]*)`, "i"))?.[1] || "").trim();
        const amt = Number(tag("TRNAMT").replace(",", "."));
        const d = tag("DTPOSTED");
        const iso = /^\d{8}/.test(d) ? `${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6,8)}` : d;
        return {
          data: iso,
          tipo: amt < 0 ? "EXPENSE" : "INCOME",
          descricao: tag("MEMO") || tag("NAME") || "Importado OFX",
          valor: String(Math.abs(amt)),
          conta: "",
          categoria: "",
        };
      }).filter(r => r.data && Number(r.valor) > 0);
    }
    const lines = text.replace(/\r/g, "").split("\n").filter(l => l.trim());
    if (lines.length < 2) return [];
    const sep = lines[0].includes(";") ? ";" : ",";
    const headers = lines[0].split(sep).map(h => h.trim().toLowerCase().replace(/"/g,""));
    return lines.slice(1).map(line => {
      const cols = line.split(sep).map(c => c.trim().replace(/^"|"$/g,""));
      const row: any = {};
      headers.forEach((h,i)=>row[h]=cols[i] ?? "");
      return {
        data: row.data || row.date || "",
        tipo: row.tipo || row.type || "EXPENSE",
        descricao: row.descricao || row.description || row["histórico"] || row.historico || "Importado",
        valor: String(row.valor || row.amount || "0"),
        conta: row.conta || row.account || "",
        categoria: row.categoria || row.category || "",
      };
    }).filter(r => Number(String(r.valor).replace(/\./g,"").replace(",",".")) > 0);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    const text = await f.text();
    const parsed = parse(text);
    setStatus("Verificando duplicadas...");
    const res = await fetch("/api/import/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: parsed }) });
    const data = await res.json();
    setRows(data.rows || parsed);
    setStatus(`${(data.rows||parsed).length} linhas lidas. ${(data.rows||[]).filter((r:any)=>r.duplicada).length} possíveis duplicadas marcadas.`);
  }

  function toggle(i: number) {
    setRows(rs => rs.map((r,idx)=> idx===i ? ({...r, duplicada: !r.duplicada}) : r));
  }

  async function confirm() {
    const toImport = rows.filter(r => !r.duplicada);
    if (toImport.length === 0) { setStatus("Nada para importar."); return; }
    setLoading(true);
    setStatus("Importando...");
    const res = await fetch("/api/import/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: toImport }) });
    const data = await res.json();
    setLoading(false);
    setStatus(data.ok ? `Importadas ${data.imported} transações.` : `Erro: ${data.error || "falha"}`);
    if (data.ok) setRows([]);
  }

  return (
    <div className="space-y-4">
      <input type="file" accept=".csv,.ofx,.qfx,text/csv,text/plain" className="input" onChange={onFile} />
      {status && <div className="text-sm text-[var(--ink2)]">{status}</div>}
      {rows.length > 0 && (
        <>
          <div className="overflow-auto max-h-96 border rounded-xl">
            <table className="table">
              <thead><tr><th>Importar</th><th>Data</th><th>Tipo</th><th>Descrição</th><th>Valor</th><th>Conta</th><th>Categoria</th></tr></thead>
              <tbody>
                {rows.map((r,i)=>(
                  <tr key={i} className={r.duplicada?"opacity-50":""}>
                    <td><input type="checkbox" checked={!r.duplicada} onChange={()=>toggle(i)} /></td>
                    <td>{r.data}</td><td>{r.tipo}</td><td>{r.descricao}</td><td>{r.valor}</td><td>{r.conta||"—"}</td><td>{r.categoria||"—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn-primary" onClick={confirm} disabled={loading}>{loading?"Importando...":"Confirmar importação"}</button>
        </>
      )}
    </div>
  );
}
