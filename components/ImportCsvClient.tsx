"use client";
import { useState } from "react";
import { parseStatement, type ImportRow as Row } from "@/lib/importParse";

export default function ImportCsvClient() {
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  function parse(text: string): Row[] {
    return parseStatement(text);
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
