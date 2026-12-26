import { brl, monthKey } from "./format";

type Tx = { amount:number; type:string; date:Date; description:string; category?:{name:string}|null; account:{name:string} };
type Account = { name:string; balance:number; type:string };
type Recurring = { description:string; amount:number; dayOfMonth:number; type:string; active:boolean };
type BudgetRow = { name:string; limit:number; spent:number; pct:number };

function norm(s:string){ return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""); }

export function isQuestion(phrase: string) {
  const n = norm(phrase.trim());
  return /^(quanto|qual|quais|como|onde|resumo|saldo|mostre|me mostre|o que|vence|tenho|gastei|ganhei|sobrou|falta|quando|previsao|previsão|fatura|patrimonio|patrimônio|investimento|reserva)\b/.test(n) || n.includes("?") || n.startsWith("listar");
}

export function answerQuestion(phrase: string, ctx: {
  month: string;
  income: number; expense: number; net: number;
  accounts: Account[]; transactions: Tx[]; byCategory: {name:string;value:number}[];
  recurring: Recurring[]; budgetRows: BudgetRow[]; totalBalance: number;
  cards?: { name: string; toPay: number; dueText: string; openSpent: number; closedSpent: number }[];
  forecast?: { endBalance: number; minBalance: number; totalIn: number; totalOut: number; horizonDays: number; events: { date: Date; label: string; amount: number }[] };
  investments?: { current: number; invested: number; result: number; wealth: number };
  reserveMonths?: number;
}): string {
  const n = norm(phrase);
  const thisMonth = monthKey(new Date());
  const monthRef = ctx.month === thisMonth ? "este mês" : `em ${ctx.month}`;

  // fatura / cartão
  if ((n.includes("fatura") || n.includes("cartao") || n.includes("cartão")) && ctx.cards) {
    if (ctx.cards.length === 0) return "Nenhum cartão de crédito cadastrado com ciclo definido.";
    const named = ctx.cards.find(c => n.includes(norm(c.name)));
    const list = named ? [named] : ctx.cards;
    return `Faturas:\n${list.map(c => `- ${c.name}: a pagar ${brl(c.toPay)} (aberta ${brl(c.openSpent)}, fechada ${brl(c.closedSpent)}, ${c.dueText})`).join("\n")}`;
  }

  // investimentos / patrimônio
  if (n.includes("investimento") || n.includes("carteira") || n.includes("btc") || n.includes("acao") || n.includes("ação") || n.includes("patrimonio") || n.includes("patrimônio")) {
    if (!ctx.investments) return "Sem dados de investimentos.";
    if (n.includes("patrimonio") || n.includes("patrimônio")) return `Patrimônio total (contas + investimentos): ${brl(ctx.investments.wealth)}. Investimentos: ${brl(ctx.investments.current)}; contas: ${brl(ctx.totalBalance)}.`;
    return `Investimentos: valor atual ${brl(ctx.investments.current)}, custo ${brl(ctx.investments.invested)}, resultado ${ctx.investments.result >= 0 ? "+" : ""}${brl(ctx.investments.result)}.`;
  }

  // reserva de emergência
  if (n.includes("reserva")) {
    return ctx.reserveMonths !== undefined ? `Sua reserva de emergência cobre aproximadamente ${ctx.reserveMonths.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} meses de despesas médias.` : "Cadastre uma meta de reserva de emergência para acompanhar.";
  }

  // projeção / próximos dias / o que vem
  if ((n.includes("proximos") || n.includes("próximos") || n.includes("previsao") || n.includes("previsão") || n.includes("vai sobrar") || n.includes("vencer")) && ctx.forecast) {
    const f = ctx.forecast;
    const top = f.events.slice(0, 6).map(e => `- ${new Date(e.date).toLocaleDateString("pt-BR")}: ${e.label} (${e.amount >= 0 ? "+" : ""}${brl(e.amount)})`).join("\n");
    return `Projeção dos próximos ${f.horizonDays} dias: entradas ${brl(f.totalIn)}, saídas ${brl(f.totalOut)}, saldo previsto ${brl(f.endBalance)} (menor ponto ${brl(f.minBalance)}).\n${top || "Nenhum evento previsto."}`;
  }

  // saldo
  if (n.includes("saldo")) {
    const accMatch = ctx.accounts.find(a => n.includes(norm(a.name)));
    if (accMatch) return `Saldo de ${accMatch.name}: ${brl(accMatch.balance)}.`;
    const lines = ctx.accounts.map(a=>`- ${a.name}: ${brl(a.balance)}`).join("\n");
    return `Saldo total: ${brl(ctx.totalBalance)}.\n${lines}`;
  }

  // quanto gastei / despesas
  if (n.includes("gastei") || n.includes("despesa") || n.includes("gastos")) {
    const cat = ctx.byCategory.find(c => n.includes(norm(c.name)) || norm(c.name).includes(n.replace(/.*(com|em)\s+/,"").trim()));
    if (cat) return `Você gastou ${brl(cat.value)} com ${cat.name} ${monthRef}.`;
    const top = ctx.byCategory.slice(0,3).map(c=>`${c.name} (${brl(c.value)})`).join(", ");
    return `Despesas ${monthRef}: ${brl(ctx.expense)}.${top ? ` Maiores categorias: ${top}.` : ""}`;
  }

  // receitas / ganhei
  if (n.includes("receita") || n.includes("ganhei") || n.includes("entrada")) {
    return `Receitas ${monthRef}: ${brl(ctx.income)}.`;
  }

  // sobrou / resultado
  if (n.includes("sobrou") || n.includes("resultado") || n.includes("balanco") || n.includes("balanço")) {
    return `Resultado ${monthRef}: ${brl(ctx.net)} (receitas ${brl(ctx.income)} - despesas ${brl(ctx.expense)}).`;
  }

  // orcamento
  if (n.includes("orcamento") || n.includes("orçamento")) {
    if (ctx.budgetRows.length === 0) return "Você ainda não definiu orçamentos para este mês.";
    const over = ctx.budgetRows.filter(b=>b.pct>=100);
    const warn = ctx.budgetRows.filter(b=>b.pct>=80 && b.pct<100);
    const lines = ctx.budgetRows.slice(0,5).map(b=>`- ${b.name}: ${brl(b.spent)}/${brl(b.limit)} (${Math.round(b.pct)}%)`).join("\n");
    const head = over.length ? `${over.length} orçamento(s) estourado(s). ` : warn.length ? `${warn.length} orçamento(s) perto do limite. ` : "Orçamentos sob controle. ";
    return head + `\n${lines}`;
  }

  // recorrentes / vence
  if (n.includes("vence") || n.includes("recorrente") || n.includes("fixo") || n.includes("contas a pagar")) {
    const today = new Date().getDate();
    const upcoming = ctx.recurring.filter(r=>r.active && r.type==="EXPENSE").map(r=>({ ...r, days: r.dayOfMonth - today })).sort((a,b)=>a.dayOfMonth-b.dayOfMonth);
    if (upcoming.length===0) return "Nenhuma despesa recorrente ativa.";
    const next = upcoming.filter(r=>r.days>=0).slice(0,5);
    const list = (next.length?next:upcoming.slice(0,5)).map(r=>`- dia ${r.dayOfMonth}: ${r.description} (${brl(r.amount)})`).join("\n");
    return `Próximas contas fixas:\n${list}`;
  }

  // resumo
  if (n.includes("resumo") || n.includes("como estou") || n.includes("visao") || n.includes("visão")) {
    const top = ctx.byCategory.slice(0,3).map(c=>`${c.name} ${brl(c.value)}`).join(", ");
    return `Resumo ${monthRef}: receitas ${brl(ctx.income)}, despesas ${brl(ctx.expense)}, resultado ${brl(ctx.net)}. Saldo total nas contas: ${brl(ctx.totalBalance)}.${ctx.investments?` Investimentos: ${brl(ctx.investments.current)}.`: ""}${top?` Top gastos: ${top}.`: ""}`;
  }

  // fallback
  const top = ctx.byCategory.slice(0,3).map(c=>`${c.name} (${brl(c.value)})`).join(", ");
  return `Posso responder sobre saldo, gastos (ex.: "quanto gastei com mercado"), receitas, orçamento, faturas, projeção de 30 dias, investimentos, recorrentes/contas a vencer e resumo do mês.\nResumo rápido ${monthRef}: receitas ${brl(ctx.income)}, despesas ${brl(ctx.expense)}, resultado ${brl(ctx.net)}.${top?` Top gastos: ${top}.`: ""}`;
}
