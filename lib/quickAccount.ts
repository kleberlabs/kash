import { BANKS, type BankKey } from "./banks";

export type QuickAccountResult = {
  name: string;
  type: "CHECKING" | "CASH" | "SAVINGS" | "CREDIT_CARD" | "INVESTMENT" | "BENEFIT" | "OTHER";
  icon: BankKey;
  color: string;
  initialBalance: number;
  creditLimit: number | null;
  closingDay: number | null;
  dueDay: number | null;
};

function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function parseShorthandMoney(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/^r\$\s*/, "");
  const m = cleaned.match(/^(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(k|mil)?$/i);
  if (!m) return null;
  let numStr = m[1];
  const suffix = (m[2] || "").toLowerCase();
  if (numStr.includes(",") && numStr.includes(".")) {
    numStr = numStr.replace(/\./g, "").replace(",", ".");
  } else if (numStr.includes(",")) {
    numStr = numStr.replace(",", ".");
  } else if (/\.\d{3}$/.test(numStr)) {
    numStr = numStr.replace(/\./g, "");
  }
  const base = parseFloat(numStr);
  if (isNaN(base) || base <= 0) return null;
  return suffix === "k" || suffix === "mil" ? base * 1000 : base;
}

const BANK_ALIASES: { key: BankKey; patterns: string[] }[] = [
  { key: "mercadopago", patterns: ["mercado pago", "mercadopago", "mp"] },
  { key: "bb", patterns: ["banco do brasil", "bb"] },
  { key: "c6", patterns: ["c6 bank", "c6"] },
  { key: "nubank", patterns: ["nubank", "nu bank", "nu"] },
  { key: "inter", patterns: ["banco inter", "inter"] },
  { key: "itau", patterns: ["itau", "itaú"] },
  { key: "bradesco", patterns: ["bradesco"] },
  { key: "caixa", patterns: ["caixa economica", "caixa", "cef"] },
  { key: "santander", patterns: ["santander"] },
  { key: "picpay", patterns: ["picpay", "pic pay"] },
  { key: "sicoob", patterns: ["sicoob"] },
  { key: "sicredi", patterns: ["sicredi"] },
  { key: "alelo", patterns: ["alelo"] },
  { key: "pluxee", patterns: ["pluxee", "sodexo"] },
  { key: "ticket", patterns: ["ticket"] },
  { key: "vr", patterns: ["vr beneficios"] },
  { key: "flash", patterns: ["flash"] },
  { key: "caju", patterns: ["caju"] },
  { key: "ifood", patterns: ["ifood beneficios", "ifood"] },
  { key: "swile", patterns: ["swile"] },
  { key: "carteira", patterns: ["carteira", "dinheiro", "especie"] },
];

const START_TRIGGER =
  /^(?:(?:criar|cria|novo|nova|adicionar|adiciona|cadastrar|cadastra)\s+)?(?:(?:um|uma)\s+)?(vale(?:\s+alimentacao|\s+refeicao)?|va|vr|beneficio|cartao(?:\s+de\s+credito|\s+credito|\s+alimentacao|\s+refeicao|\s+beneficio)?|conta(?:\s+corrente|\s+poupanca|\s+salario|\s+investimento|\s+cc)?|poupanca)\b/i;

const BLOCK_WORDS = /\b(paguei|comprei|gastei|recebi|transferi|fatura|pix\s+para|pix\s+recebido)\b/i;

export function parseQuickAccountPhrase(phrase: string): QuickAccountResult | null {
  const raw = phrase.trim();
  if (!raw) return null;
  const n = norm(raw);

  if (BLOCK_WORDS.test(n)) return null;
  const startMatch = n.match(START_TRIGGER);
  if (!startMatch) return null;

  const triggerText = startMatch[1];

  // Determine account type
  let type: QuickAccountResult["type"] = "CHECKING";
  if (
    triggerText.startsWith("vale") ||
    triggerText === "va" ||
    triggerText === "vr" ||
    triggerText === "beneficio" ||
    /\b(alimentacao|refeicao|vale|beneficio|alelo|pluxee|sodexo|ticket|flash|caju|swile)\b/.test(n)
  ) {
    type = "BENEFIT";
  } else if (triggerText.startsWith("cartao") || /\bcredito\b/.test(n)) {
    type = "CREDIT_CARD";
  } else if (triggerText.includes("poupanca") || /\bpoupanca\b/.test(n)) {
    type = "SAVINGS";
  } else if (triggerText.includes("investimento") || /\binvestimento\b|\bcorretora\b/.test(n)) {
    type = "INVESTMENT";
  } else if (/\bcarteira\b|\bdinheiro\b/.test(n)) {
    type = "CASH";
  }

  // Extract creditLimit: "limite 20k", "limite 20 mil", "limite de 5000"
  let creditLimit: number | null = null;
  const limitMatch = n.match(/\blimite\s+(?:de\s+)?(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(k|mil)?\b/i);
  if (limitMatch) {
    creditLimit = parseShorthandMoney(`${limitMatch[1]}${limitMatch[2] ? " " + limitMatch[2] : ""}`);
  }

  // Extract initialBalance: "saldo 1500", "saldo inicial 2k", "com 500"
  let initialBalance = 0;
  const balMatch = n.match(/\b(?:saldo(?:\s+inicial)?|inicial)\s+(?:de\s+)?(?:r\$\s*)?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(k|mil)?\b/i);
  if (balMatch) {
    const parsedBal = parseShorthandMoney(`${balMatch[1]}${balMatch[2] ? " " + balMatch[2] : ""}`);
    if (parsedBal !== null) initialBalance = parsedBal;
  }

  // Extract dueDay: "vence dia 05", "vence 5", "vencimento dia 10"
  let dueDay: number | null = null;
  const dueMatch = n.match(/\b(?:vence|vencimento)\s+(?:no\s+)?(?:dia\s+)?(\d{1,2})\b/i);
  if (dueMatch) {
    const d = Number(dueMatch[1]);
    if (d >= 1 && d <= 28) dueDay = d;
  }

  // Extract closingDay: "fecha dia 28", "fechamento 25"
  let closingDay: number | null = null;
  const closeMatch = n.match(/\b(?:fecha|fechamento)\s+(?:no\s+)?(?:dia\s+)?(\d{1,2})\b/i);
  if (closeMatch) {
    const d = Number(closeMatch[1]);
    if (d >= 1 && d <= 28) closingDay = d;
  }

  // Match bank
  let bankKey: BankKey = "outro";
  let matchedBankName = "";
  for (const entry of BANK_ALIASES) {
    for (const p of entry.patterns) {
      const re = new RegExp(`\\b${p.replace(/\s+/g, "\\s+")}\\b`, "i");
      if (re.test(n)) {
        bankKey = entry.key;
        matchedBankName = BANKS.find(b => b.key === entry.key)?.name || "";
        break;
      }
    }
    if (bankKey !== "outro") break;
  }

  const bank = BANKS.find(b => b.key === bankKey) || BANKS[BANKS.length - 1];

  // Build clean display name
  let name = "";
  if (matchedBankName) {
    if (type === "BENEFIT") {
      const cleanBank = matchedBankName.replace(/\s*\(VA\/VR\)|\s*Benefícios|\s*\/ Sodexo/gi, "").trim();
      const suffix = /\brefeicao\b|\bvr\b/.test(n) ? "VR" : /\balimentacao\b|\bva\b/.test(n) ? "VA" : "Benefícios";
      name = `${cleanBank} ${suffix}`;
    } else if (type === "CREDIT_CARD") name = `${matchedBankName} Cartão`;
    else if (type === "SAVINGS") name = `${matchedBankName} Poupança`;
    else if (type === "INVESTMENT") name = `${matchedBankName} Investimentos`;
    else if (type === "CASH") name = matchedBankName;
    else name = `${matchedBankName} Conta`;
  } else if (type === "BENEFIT" && /\bvr\b/.test(n)) {
    bankKey = "vr";
    name = "VR Benefícios";
  } else {
    // Fallback custom name from remaining words
    const cleaned = raw
      .replace(/^(?:(?:criar|cria|novo|nova|adicionar|adiciona|cadastrar|cadastra)\s+)?(?:(?:um|uma)\s+)?(?:cart[aã]o(?:\s+de\s+cr[eé]dito|\s+cr[eé]dito)?|conta(?:\s+corrente|\s+poupan[cç]a|\s+sal[aá]rio|\s+investimento)?|poupan[cç]a)\b/i, "")
      .replace(/\blimite\s+(?:de\s+)?(?:r\$\s*)?[\d.,]+\s*(?:k|mil)?\b/gi, "")
      .replace(/\b(?:saldo(?:\s+inicial)?|inicial)\s+(?:de\s+)?(?:r\$\s*)?[\d.,]+\s*(?:k|mil)?\b/gi, "")
      .replace(/\b(?:vence|vencimento|fecha|fechamento)\s+(?:no\s+)?(?:dia\s+)?\d{1,2}\b/gi, "")
      .replace(/\b(?:cc|corrente|cr[eé]dito|de|do|da)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    const baseName = cleaned
      ? cleaned.replace(/\b\w/g, c => c.toUpperCase())
      : type === "CREDIT_CARD"
        ? "Novo Cartão"
        : type === "SAVINGS"
          ? "Nova Poupança"
          : "Nova Conta";
    name = type === "CREDIT_CARD" && !/cart[aã]o/i.test(baseName) ? `${baseName} Cartão` : baseName;
  }

  const finalBank = BANKS.find(b => b.key === bankKey) || bank;

  return {
    name,
    type,
    icon: finalBank.key,
    color: finalBank.color,
    initialBalance,
    creditLimit,
    closingDay,
    dueDay,
  };
}
