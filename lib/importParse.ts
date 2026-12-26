export type ImportRow = { data: string; tipo: string; descricao: string; valor: string; conta: string; categoria: string; duplicada?: boolean };

export function parseStatement(text: string): ImportRow[] {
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

export function normImport(s: string) {
  return (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, "").trim();
}
export function parseAmount(v: string) {
  const raw = String(v || "").trim();
  if (/^-?\d+\.\d{1,2}$/.test(raw)) return Math.abs(Number(raw)); // OFX
  return Math.abs(Number(raw.replace(/\./g, "").replace(",", ".")));
}
export function parseDate(v: string) {
  const s = String(v || "").trim();
  if (/^\d{8}$/.test(s)) return new Date(`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T12:00:00`); // OFX
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return new Date(s.slice(0,10) + "T12:00:00");
  const m = s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
  if (m) return new Date(`${m[3]}-${m[2]}-${m[1]}T12:00:00`);
  const d = new Date(s);
  return isNaN(d.getTime()) ? new Date() : d;
}
