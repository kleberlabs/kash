export type QuickAddResult = {
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: number;
  description: string;
  date: Date;
  categoryId?: string | null;
  accountId?: string | null;
  installments?: number;
  installmentTotal?: number;
};

const incomeWords = ["recebi", "receita", "salario", "salário", "pix recebido", "ganhei", "entrada", "renda", "freela", "depósito", "deposito"];
const transferWords = ["transferi", "transferencia", "transferência", "pix para", "paguei fatura"];

function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function parseQuickPhrase(phrase: string, opts: { categories: {id:string;name:string;type:string}[]; accounts: {id:string;name:string}[] }) : QuickAddResult | null {
  const raw = phrase.trim();
  if (!raw) return null;
  const n = norm(raw);

  // installments: "3x", "em 10x", "10 parcelas"
  let installments = 1;
  const instM = n.match(/\b(?:em\s+)?(\d{1,2})\s*x\b/) || n.match(/\b(\d{1,2})\s*(?:vezes|parcelas?)\b/);
  if (instM) { installments = Math.max(1, Math.min(48, Number(instM[1]))); }

  // amount: prefer value near currency or the largest/most money-like; ignore the installment number
  const moneyMatches = [...raw.matchAll(/(?:r\$\s*)?(\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})|\d+(?:\.\d{1,2})?)/gi)];
  const candidates = moneyMatches.map(x => {
    const token = x[1];
    const val = parseFloat(token.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    const idx = x.index ?? 0;
    const ctx = raw.slice(Math.max(0, idx-3), idx+token.length+3).toLowerCase();
    const isInstallment = new RegExp(`\\b${token}\\s*x\\b`).test(ctx) || new RegExp(`\\b${token}\\s*(?:vezes|parcelas)\\b`).test(ctx);
    return { token, val, idx, isInstallment, hasCurrency: /r\$\s*$/i.test(raw.slice(Math.max(0,idx-3), idx)) || /r\$/i.test(x[0]) };
  }).filter(c => !isNaN(c.val) && c.val > 0 && !c.isInstallment);
  if (candidates.length === 0) return null;
  const pick = candidates.find(c=>c.hasCurrency) || candidates.sort((a,b)=>b.val-a.val)[0];
  const amount = pick.val;
  if (!amount || amount <= 0) return null;

  let type: "INCOME" | "EXPENSE" | "TRANSFER" = "EXPENSE";
  if (incomeWords.some(w => n.includes(norm(w)))) type = "INCOME";
  if (transferWords.some(w => n.includes(norm(w)))) type = "TRANSFER";

  // date
  const date = new Date();
  date.setHours(12,0,0,0);
  if (n.includes("ontem")) date.setDate(date.getDate() - 1);
  const dm = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
  if (dm) {
    const day = Number(dm[1]); const month = Number(dm[2]) - 1; const year = dm[3] ? Number(dm[3].length===2 ? "20"+dm[3] : dm[3]) : date.getFullYear();
    const d = new Date(year, month, day, 12, 0, 0);
    if (!isNaN(d.getTime())) { date.setTime(d.getTime()); }
  }

  // account
  let accountId: string | null = null;
  for (const a of opts.accounts) {
    const na = norm(a.name);
    if (na && n.includes(na)) { accountId = a.id; break; }
  }
  // common aliases
  if (!accountId) {
    const aliases: Record<string, string[]> = {
      "nubank": ["nubank","nu"], "inter": ["inter"], "itau": ["itau"], "bradesco": ["bradesco"],
      "caixa": ["caixa"], "santander": ["santander"], "mercado": ["mercado pago","mercadopago"],
      "alelo": ["alelo"], "pluxee": ["pluxee","sodexo"], "ticket": ["ticket"], "vr": ["vr"],
      "flash": ["flash"], "caju": ["caju"], "ifood": ["ifood beneficios"], "swile": ["swile"],
      "carteira": ["carteira","dinheiro"], "pix": ["pix"],
    };
    for (const a of opts.accounts) {
      const na = norm(a.name);
      for (const [key, vals] of Object.entries(aliases)) {
        if (na.includes(key) && vals.some(v => n.includes(v))) { accountId = a.id; break; }
      }
      if (accountId) break;
    }
  }

  // category
  let categoryId: string | null = null;
  let bestScore = 0;
  for (const c of opts.categories) {
    const nc = norm(c.name);
    if (!nc) continue;
    if (n.includes(nc)) { categoryId = c.id; bestScore = 100; break; }
  }
  if (!categoryId) {
    const keywordMap: Record<string, string[]> = {
      "mercado": ["mercado","supermercado","compras","feira"],
      "aliment": ["almoco","almoço","jantar","lanche","ifood","restaurante","comida","cafe","café","padaria","pizza","burger"],
      "transporte": ["uber","99","gasolina","combustivel","combustível","onibus","ônibus","metro","metrô","estacionamento"],
      "moradia": ["aluguel","condominio","condomínio","luz","energia","agua","água","internet","gas","gás"],
      "saude": ["farmacia","farmácia","remedio","remédio","medico","médico","consulta","exame"],
      "assin": ["netflix","spotify","assinatura","prime","youtube"],
      "salario": ["salario","salário"],
      "freela": ["freela","freelance","projeto"],
    };
    for (const c of opts.categories) {
      const nc = norm(c.name);
      for (const [key, words] of Object.entries(keywordMap)) {
        if (nc.includes(key) && words.some(w => n.includes(w))) { categoryId = c.id; break; }
      }
      if (categoryId) break;
    }
  }
  // ensure category type matches
  if (categoryId) {
    const cat = opts.categories.find(c=>c.id===categoryId);
    if (cat && type !== "TRANSFER") {
      if (cat.type === "INCOME") type = "INCOME";
      if (cat.type === "EXPENSE" && type === "INCOME" && !incomeWords.some(w=>n.includes(norm(w)))) type = "EXPENSE";
    }
  }

  // description: remove amount and common tokens
  let description = raw
    .replace(/r\$\s*/ig, "")
    .replace(/\b(?:em\s+)?\d{1,2}\s*x\b/ig, " ")
    .replace(/\b\d{1,2}\s*(?:vezes|parcelas?)\b/ig, " ")
    .replace(/\b\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})|\d+(?:\.\d{1,2})?\b/g, "")
    .replace(/\b(hoje|ontem|no|na|em|com|de|do|da|pelo|pela|por|reais|real|parcelado|parcela|vezes|total|geral|cartao|cartão|conta|pix)\b/ig, " ")
    .replace(/\b(nubank|inter|itau|itaú|bradesco|caixa|santander|picpay|mercado pago|c6|alelo|pluxee|sodexo|ticket|flash|caju|swile|carteira|dinheiro)\b/ig, " ")
    .replace(/\b\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?\b/g, " ")
    .replace(/\s+/g, " ").trim();
  if (!description) description = type === "INCOME" ? "Receita" : type === "TRANSFER" ? "Transferência" : "Despesa";
  // capitalize first letter
  description = description.charAt(0).toUpperCase() + description.slice(1);

  return { type, amount, description, date, categoryId, accountId, installments, installmentTotal: installments > 1 ? amount : undefined };
}
