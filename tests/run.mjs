import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import assert from "assert";
import ts from "typescript";

const cache = {};
function loadTs(file) {
  const full = path.resolve("lib", file.endsWith(".ts") ? file : file + ".ts");
  if (cache[full]) return cache[full].exports;
  const mod = { exports: {} };
  cache[full] = mod;
  const src = fs.readFileSync(full, "utf8");
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const fn = new Function("require", "module", "exports", out);
  fn((req) => {
    if (req === "./db") return { prisma: {} };
    if (req === "fs") return fs;
    if (req === "os") return os;
    if (req === "path") return path;
    if (req === "crypto") return crypto;
    if (req.startsWith(".")) return loadTs(req);
    throw new Error("Unexpected dep in test: " + req);
  }, mod, mod.exports);
  return mod.exports;
}

const { parseQuickPhrase } = loadTs("quickAdd.ts");
const { isQuestion, answerQuestion } = loadTs("command.ts");
const { buildInsights } = loadTs("insights.ts");

const cats = [
  { id:"c1", name:"Mercado", type:"EXPENSE" },
  { id:"c2", name:"Moradia", type:"EXPENSE" },
  { id:"c3", name:"Salário", type:"INCOME" },
];
const accounts = [ { id:"a1", name:"Nubank Conta" }, { id:"a2", name:"Nubank Cartão" }, { id:"a3", name:"Itaú Conta" } ];

// 1. simple expense with account alias
let r = parseQuickPhrase("mercado 85,90 nubank", { categories: cats, accounts });
assert.equal(r.type, "EXPENSE");
assert.equal(r.amount, 85.9);
assert.equal(r.categoryId, "c1");
assert.equal(r.accountId, "a1");
assert.equal(r.description, "Mercado");

// 2. income
r = parseQuickPhrase("salário 3500 itau", { categories: cats, accounts });
assert.equal(r.type, "INCOME");
assert.equal(r.amount, 3500);
assert.equal(r.accountId, "a3");

// 3. yesterday
r = parseQuickPhrase("uber 24 ontem nubank", { categories: cats, accounts });
assert.equal(r.amount, 24);
assert.equal(r.date.getDate(), new Date(Date.now() - 86400000).getDate());

// 4. installment phrase (the case user reported!)
r = parseQuickPhrase("geladeira 2850 em 10x nubank cartão", { categories: cats, accounts });
assert.equal(r.amount, 2850);
assert.equal(r.installments, 10);
assert.equal(r.description.toLowerCase(), "geladeira");
assert.equal(r.accountId, "a2");

// 5. messy installment phrase
r = parseQuickPhrase("Geladeira parcelado vezes total geral 2850", { categories: cats, accounts });
assert.equal(r.amount, 2850);
assert.equal(r.description.toLowerCase(), "geladeira");

// 6. questions
assert.equal(isQuestion("quanto gastei com mercado?"), true);
assert.equal(isQuestion("qual meu saldo"), true);
assert.equal(isQuestion("mercado 85,90 nubank"), false);
const ans = answerQuestion("qual meu saldo?", { month:"2026-12", income:10000, expense:8000, net:2000, accounts:[{name:"Nubank Conta",balance:1234.56,type:"CHECKING"}], transactions:[], byCategory:[], recurring:[], budgetRows:[], totalBalance:1234.56 });
assert.ok(ans.includes("1.234,56"), ans);
const ans2 = answerQuestion("quanto gastei com mercado?", { month:"2026-12", income:10000, expense:8000, net:2000, accounts:[], transactions:[], byCategory:[{name:"Mercado",value:860.34}], recurring:[], budgetRows:[], totalBalance:0 });
assert.ok(ans2.includes("860,34"), ans2);
const ans3 = answerQuestion("quanto tenho de reserva?", { month:"2026-12", income:10000, expense:8000, net:2000, accounts:[], transactions:[], byCategory:[], recurring:[], budgetRows:[], totalBalance:0, reserveMonths:4.5 });
assert.ok(ans3.includes("4,5 meses"), ans3);

// 7. insights (over budget + duplicate)
const ins = buildInsights({
  month:"2026-12", income:10000, expense:9000, net:1000,
  budgetRows:[{name:"Mercado",limit:1000,spent:1200,pct:120}],
  upcoming:[{id:"r1",description:"Internet",amount:129.99,dayOfMonth:new Date().getDate()+2,type:"EXPENSE",active:true,isVariable:false}],
  transactions:[
    { id:"t1",amount:50,type:"EXPENSE",date:new Date("2026-12-10T12:00:00"),description:"Uber",accountId:"a1" },
    { id:"t2",amount:50,type:"EXPENSE",date:new Date("2026-12-10T12:00:00"),description:"Uber",accountId:"a1" },
  ],
  byCategory:[{name:"Mercado",value:1200}],
  prevByCategory:{ Mercado: 700 },
  totalBalance:27159.92,
});
assert.ok(ins.some(i=>i.title.includes("estourado")), JSON.stringify(ins));
assert.ok(ins.some(i=>i.title.includes("duplicado")), JSON.stringify(ins));
assert.ok(ins.some(i=>i.title.includes("acima do normal")), JSON.stringify(ins));

// 8. ciclos de fatura e pagamento de cartão
const { summarizeCards, dueLabel } = loadTs("cards.ts");
const ref = new Date(2026, 11, 15, 12);
const cards = summarizeCards(
  [{ id:"cc1", name:"Nubank Cartão", type:"CREDIT_CARD", closingDay:10, dueDay:20, initialBalance:0 }],
  [
    { id:"t1", accountId:"cc1", type:"EXPENSE", amount:300, date:new Date(2026,10,28,12), description:"Mercado" },
    { id:"t2", accountId:"cc1", type:"EXPENSE", amount:120, date:new Date(2026,11,12,12), description:"Uber" },
    { id:"t3", accountId:"bank", transferToId:"cc1", type:"TRANSFER", amount:200, date:new Date(2026,11,14,12), description:"Pagamento fatura" },
  ],
  ref
);
assert.equal(cards[0].open.spent, 120);
assert.equal(cards[0].closed.spent, 300);
assert.equal(cards[0].toPay, 220);
assert.ok(dueLabel(cards[0].closed.due, ref).includes("5 dias"), dueLabel(cards[0].closed.due, ref));

// 9. projeção de saldo (fixos, parcelas, faturas)
const { buildForecast } = loadTs("forecast.ts");
const fc = buildForecast({
  accounts: [
    { id:"bank", name:"Nubank", type:"CHECKING", initialBalance:1000 },
    { id:"cc1", name:"Nubank Cartão", type:"CREDIT_CARD", initialBalance:-220, closingDay:10, dueDay:20 },
  ],
  allTx: [
    { id:"p1", accountId:"bank", type:"EXPENSE", amount:250, date:new Date(2026,11,5,12), description:"Geladeira (1/2)", installmentGroupId:"g1", installmentIndex:1, installmentCount:2 },
  ],
  recurring: [{ id:"r1", description:"Internet", amount:100, dayOfMonth:20, type:"EXPENSE", active:true, frequency:"MONTHLY", accountId:"bank" }],
  autoPlans: [],
  horizonDays: 30,
  ref,
});
assert.ok(fc.events.some(e => e.kind === "installment" && e.label.includes("(2/2)")), JSON.stringify(fc.events));
assert.ok(fc.events.some(e => e.kind === "recurring" && e.label === "Internet"), JSON.stringify(fc.events));
assert.ok(fc.events.some(e => e.kind === "card" && e.amount === -220), JSON.stringify(fc.events));

// 10. regras de categorização aprendidas
const { extractKeyword, findRuleMatch } = loadTs("categorize.ts");
assert.equal(extractKeyword("Ifood entrega de almoço"), "ifood");
const rules = [{ id:"r1", keyword:"ifood", categoryId:"c1", type:"EXPENSE" }];
assert.equal(findRuleMatch("IFOOD pedido ontem", rules, "EXPENSE")?.categoryId, "c1");
assert.equal(findRuleMatch("IFOOD pedido ontem", rules, "INCOME"), null);

// 11. cartões com limite de crédito
const cardsWithLimit = summarizeCards(
  [
    { id:"cl1", name:"Cartão Normal", type:"CREDIT_CARD", closingDay:10, dueDay:20, creditLimit:1000, initialBalance:-400 },
    { id:"cl2", name:"Cartão Estourado", type:"CREDIT_CARD", closingDay:10, dueDay:20, creditLimit:500, initialBalance:-650 },
    { id:"cl3", name:"Cartão Sem Limite", type:"CREDIT_CARD", closingDay:10, dueDay:20, creditLimit:null, initialBalance:-200 },
  ],
  [],
  ref
);
assert.equal(cardsWithLimit[0].limit, 1000);
assert.equal(cardsWithLimit[0].usedLimit, 400);
assert.equal(cardsWithLimit[0].availableLimit, 600);
assert.equal(cardsWithLimit[0].limitPct, 40);
assert.equal(cardsWithLimit[1].availableLimit, 0);
assert.equal(cardsWithLimit[1].limitPct, 130);
assert.equal(cardsWithLimit[2].limit, null);
assert.equal(cardsWithLimit[2].availableLimit, null);
assert.equal(cardsWithLimit[2].limitPct, null);

// 12. projeção longo prazo + correção de parcelas + reserva de emergência + resumo mensal
const { calcEmergencyReserve, buildMonthlyProjectionSummary } = loadTs("forecast.ts");
const fcYear = buildForecast({
  accounts: [{ id:"bank", name:"Nubank", type:"CHECKING", initialBalance:12000 }],
  allTx: [
    { id:"inst1", accountId:"bank", type:"EXPENSE", amount:250, date:new Date(2026,11,5,12), description:"TV (1/2)", installmentGroupId:"g2", installmentIndex:1, installmentCount:2 },
  ],
  recurring: [{ id:"rec1", description:"Aluguel", amount:1500, dayOfMonth:10, type:"EXPENSE", active:true, frequency:"MONTHLY", accountId:"bank" }],
  autoPlans: [],
  horizonDays: 365,
  ref,
});
const instEvents = fcYear.events.filter(e => e.kind === "installment");
assert.equal(instEvents.length, 1, JSON.stringify(instEvents));
assert.ok(instEvents[0].label.includes("(2/2)"), instEvents[0].label);
assert.ok(!instEvents.some(e => e.label.includes("(3/2)")), JSON.stringify(instEvents));
const recEvents = fcYear.events.filter(e => e.kind === "recurring" && e.label === "Aluguel");
assert.ok(recEvents.length >= 11, `Esperado >=11 recorrentes em 365d, veio ${recEvents.length}`);
const monthly = buildMonthlyProjectionSummary(fcYear);
assert.ok(monthly.length >= 11, `Esperado >=11 meses no resumo, veio ${monthly.length}`);
const reserve = calcEmergencyReserve({
  liquidBalance: 12000,
  allTx: [
    { type:"EXPENSE", amount:2000, date:new Date(2026,9,10,12) },
    { type:"EXPENSE", amount:3000, date:new Date(2026,10,10,12) },
    { type:"EXPENSE", amount:4000, date:new Date(2026,11,10,12) },
    { type:"INCOME", amount:9000, date:new Date(2026,11,5,12) },
  ],
  ref,
});
assert.equal(reserve.avgMonthlyExpense, 3000);
assert.equal(reserve.reserveMonths, 4);
assert.equal(reserve.target6Months, 18000);
assert.equal(reserve.gapTo6Months, 6000);

// 13. modo casal (rateio e acerto)
const { calcSplits, calcSettlement } = loadTs("couple.ts");
const eqSplits = calcSplits({ mode:"EQUAL", amount:100, memberIds:["u1","u2"] });
assert.equal(eqSplits[0].amount, 50);
assert.equal(eqSplits[1].amount, 50);
const fpSplits = calcSplits({ mode:"FULL_PAYER", amount:100, paidById:"u1", memberIds:["u1","u2"] });
assert.equal(fpSplits[0].amount, 100);
assert.equal(fpSplits[1].amount, 0);
const foSplits = calcSplits({ mode:"FULL_OTHER", amount:100, paidById:"u1", memberIds:["u1","u2"] });
assert.equal(foSplits[0].amount, 0);
assert.equal(foSplits[1].amount, 100);
const pctSplits = calcSplits({ mode:"PERCENT", amount:200, memberIds:["u1","u2"], percents:{ u1:70, u2:30 } });
assert.equal(pctSplits[0].amount, 140);
assert.equal(pctSplits[1].amount, 60);
const settlement = calcSettlement([
  { amount:300, paidById:"u1", scope:"SHARED", type:"EXPENSE", splits: calcSplits({ mode:"EQUAL", amount:300, memberIds:["u1","u2"] }) },
  { amount:100, paidById:"u2", scope:"SHARED", type:"EXPENSE", splits: calcSplits({ mode:"EQUAL", amount:100, memberIds:["u1","u2"] }) },
], ["u1","u2"]);
assert.equal(settlement.balances[0].net, 100);
assert.equal(settlement.balances[1].net, -100);
assert.ok(settlement.message.includes("u1 recebe 100.00 de u2"), settlement.message);

// 14. importação CSV/OFX e backup
const { parseStatement, parseAmount, parseDate } = loadTs("importParse.ts");
const csvRows = parseStatement("data;tipo;descricao;valor;conta;categoria\n2026-12-01;EXPENSE;Padaria;15,50;Nubank;Alimentação\n2026-12-02;INCOME;Pix;100,00;Nubank;Outros");
assert.equal(csvRows.length, 2);
assert.equal(csvRows[0].descricao, "Padaria");
assert.equal(parseAmount(csvRows[0].valor), 15.5);
assert.equal(parseDate("05/12/2026").getDate(), 5);
const ofxRows = parseStatement("<OFX><STMTTRN><TRNAMT>-42.90<DTPOSTED>20261215<MEMO>Farmacia</STMTTRN></OFX>");
assert.equal(ofxRows.length, 1);
assert.equal(ofxRows[0].tipo, "EXPENSE");
assert.equal(ofxRows[0].data, "2026-12-15");
assert.equal(parseAmount(ofxRows[0].valor), 42.9);
const { getDbPath } = loadTs("backup.ts");
assert.ok(getDbPath().endsWith(".db"), getDbPath());

// 15. dívidas e financiamentos
const { summarizeDebts } = loadTs("debts.ts");
const debtSum = summarizeDebts([
  {
    id:"d1", name:"Carro", kind:"FINANCING", totalAmount:40000, remainingAmount:20000,
    monthlyPayment:2000, totalInstallments:20, paidInstallments:10, dueDay:15,
    nextDueDate:new Date(2026, 10, 15, 12), status:"ACTIVE",
  },
  {
    id:"d2", name:"Acordo", kind:"AGREEMENT", totalAmount:3000, remainingAmount:1000,
    monthlyPayment:500, totalInstallments:6, paidInstallments:4, dueDay:20,
    nextDueDate:new Date(2026, 11, 20, 12), status:"ACTIVE",
  },
  {
    id:"d3", name:"Quitada", kind:"LOAN", totalAmount:5000, remainingAmount:0,
    monthlyPayment:0, paidInstallments:5, dueDay:10, status:"PAID",
  },
], 10000, ref);
assert.equal(debtSum.activeCount, 2);
assert.equal(debtSum.paidCount, 1);
assert.equal(debtSum.totalRemaining, 21000);
assert.equal(debtSum.monthlyCommitment, 2500);
assert.equal(debtSum.incomeCommitmentPct, 25);
assert.equal(debtSum.overdueCount, 1);
assert.ok(debtSum.debtFreeDate instanceof Date);
assert.equal(debtSum.debtFreeDate.getFullYear(), 2027);
assert.equal(debtSum.debtFreeDate.getMonth(), 9); // 10 meses após dez/2026 -> out/2027

// 16. backup criptografado AES-256-GCM
const { encryptBackupBuffer, decryptBackupBuffer } = loadTs("cryptoBackup.ts");
const sampleDb = Buffer.from("SQLite format 3\0" + "dados-financeiros-de-teste".repeat(10));
const enc = encryptBackupBuffer(sampleDb, "SenhaForte123!");
assert.ok(enc.subarray(0, 8).toString("utf8") === "KASHENC1");
const dec = decryptBackupBuffer(enc, "SenhaForte123!");
assert.ok(dec.equals(sampleDb));
assert.throws(() => decryptBackupBuffer(enc, "SenhaErrada"));
const tampered = Buffer.from(enc);
tampered[tampered.length - 1] ^= 0xff;
assert.throws(() => decryptBackupBuffer(tampered, "SenhaForte123!"));
assert.throws(() => decryptBackupBuffer(Buffer.from("lixo"), "SenhaForte123!"));

// 17. projeção respeitando meses pulados (RecurringSkip)
const fcSkip = buildForecast({
  accounts: [{ id:"bank", name:"Nubank", type:"CHECKING", initialBalance:5000 }],
  allTx: [],
  recurring: [{ id:"rskip", description:"Academia", amount:120, dayOfMonth:20, type:"EXPENSE", active:true, frequency:"MONTHLY", accountId:"bank" }],
  autoPlans: [],
  skippedRuleMonths: [{ recurringRuleId:"rskip", month:"2026-12" }],
  horizonDays: 60,
  ref,
});
const skipEvents = fcSkip.events.filter(e => e.label === "Academia");
assert.ok(!skipEvents.some(e => new Date(e.date).getMonth() === 11 && new Date(e.date).getFullYear() === 2026), "Dez/2026 deveria estar pulado");
assert.ok(skipEvents.some(e => new Date(e.date).getMonth() === 0 && new Date(e.date).getFullYear() === 2027), "Jan/2027 deveria aparecer");

// 18. impostos (DARF) e posição IRPF
const { calcInvestmentTaxes, buildDividendCalendar, buildIncomeRuler, simulateSnowball } = loadTs("investments.ts");
const taxRes = calcInvestmentTaxes([
  // venda de ações <= 20k com lucro (isento)
  { id:"m1", assetId:"a1", type:"SELL", quantity:100, price:50, total:5000, date:new Date(2026, 9, 10, 12), asset:{ ticker:"PETR4", name:"Petrobras", kind:"STOCK", avgPrice:40 } },
  // venda de FII com lucro de 1000 -> DARF 20% = 200
  { id:"m2", assetId:"a2", type:"SELL", quantity:100, price:110, total:11000, date:new Date(2026, 10, 10, 12), asset:{ ticker:"MXRF11", name:"Maxi Renda", kind:"FII", avgPrice:100 } },
], [
  { id:"a1", ticker:"PETR4", name:"Petrobras", kind:"STOCK", quantity:200, avgPrice:40, currentPrice:45 },
]);
const octTax = taxRes.rows.find(r => r.month === "2026-10");
const novTax = taxRes.rows.find(r => r.month === "2026-11");
assert.equal(octTax.status, "ISENTO");
assert.equal(octTax.darfDue, 0);
assert.equal(novTax.status, "DARF");
assert.equal(novTax.darfDue, 200);
assert.equal(taxRes.irpfPositions[0].totalCost, 8000);

// 19. calendário e régua de proventos
const divMovs = [
  { id:"d1", assetId:"a1", type:"DIVIDEND", quantity:0, price:0, total:300, date:new Date(2026, 11, 15, 12), asset:{ ticker:"PETR4", name:"Petrobras", kind:"STOCK", avgPrice:40 } },
  { id:"d2", assetId:"a2", type:"DIVIDEND", quantity:0, price:0, total:100, date:new Date(2026, 11, 18, 12), asset:{ ticker:"MXRF11", name:"Maxi Renda", kind:"FII", avgPrice:10 } },
];
const cal = buildDividendCalendar(divMovs);
assert.equal(cal.total12m, 400);
assert.equal(cal.months[0].month, "2026-12");
const ruler = buildIncomeRuler(divMovs);
assert.equal(ruler[0].ticker, "PETR4");
assert.equal(ruler[0].pct, 75);

// 20. simulador Efeito Bola de Neve
const snow = simulateSnowball({ initialAmount: 10000, monthlyContribution: 500, annualYieldPct: 8, annualGrowthPct: 4, yearsList: [5, 10] });
assert.equal(snow.length, 2);
assert.ok(snow[1].finalValue > snow[0].finalValue);
assert.ok(snow[1].monthlyPassiveIncome > 0);

// 21. alertas unificados (faturas, dívidas e proventos agendados)
const unifiedIns = buildInsights({
  month: "2026-12", income: 10000, expense: 3000, net: 7000,
  budgetRows: [], upcoming: [], transactions: [], byCategory: [], prevByCategory: {}, totalBalance: 5000,
  cards: [{ name: "Nubank Cartão", toPay: 850, closedDue: new Date(2026, 11, 17, 12) }],
  debts: [{ name: "Financiamento", remainingAmount: 10000, monthlyPayment: 900, nextDueDate: new Date(2026, 11, 10, 12), status: "ACTIVE" }],
  scheduledDividends: [{ ticker: "MXRF11", payDate: new Date(2026, 11, 15, 12), estimatedTotal: 42.5, status: "SCHEDULED" }],
  ref,
});
assert.ok(unifiedIns.some(i => i.title.includes("Fatura vencendo")), JSON.stringify(unifiedIns));
assert.ok(unifiedIns.some(i => i.title.includes("Dívida em atraso")), JSON.stringify(unifiedIns));
assert.ok(unifiedIns.some(i => i.title.includes("Provento hoje: MXRF11")), JSON.stringify(unifiedIns));

// 22. parser de proventos Brapi
const { parseBrapiDividends } = loadTs("dividendsSync.ts");
const parsedDivs = parseBrapiDividends({
  results: [{
    dividendsData: {
      cashDividends: [
        { paymentDate: "2026-12-20T00:00:00.000Z", lastDatePrior: "2026-12-10T00:00:00.000Z", rate: 0.11, label: "RENDIMENTO" },
        { paymentDate: "2025-01-10T00:00:00.000Z", lastDatePrior: "2025-01-02T00:00:00.000Z", rate: 0.10, label: "DIVIDENDO" },
      ],
    },
  }],
}, "MXRF11", 200, ref);
assert.equal(parsedDivs.length, 1);
assert.equal(parsedDivs[0].kind, "RENDIMENTO");
assert.equal(parsedDivs[0].estimatedTotal, 22);

// 23. internacionalização (10 idiomas)
const { LOCALES, normalizeLocale, t, speechLocale } = loadTs("i18n.ts");
assert.equal(LOCALES.length, 10);
assert.equal(normalizeLocale("en-US"), "en");
assert.equal(normalizeLocale("unknown"), "pt-BR");
for (const l of LOCALES) {
  assert.ok(t(l.code, "nav.dashboard").length > 0, l.code);
  assert.ok(t(l.code, "nav.investments").length > 0, l.code);
  assert.ok(speechLocale(l.code).includes("-"), l.code);
}
assert.equal(t("en", "nav.debts"), "Debts");
assert.equal(t("es", "nav.debts"), "Deudas");
assert.equal(t("ja", "nav.investments"), "投資");

// 24. criação de contas e cartões por frase (Central de Comando)
const { parseQuickAccountPhrase } = loadTs("quickAccount.ts");
const qCard1 = parseQuickAccountPhrase("cartão crédito santander limite 20k vence dia 05");
assert.ok(qCard1);
assert.equal(qCard1.type, "CREDIT_CARD");
assert.equal(qCard1.icon, "santander");
assert.equal(qCard1.name, "Santander Cartão");
assert.equal(qCard1.creditLimit, 20000);
assert.equal(qCard1.dueDay, 5);
const qCard2 = parseQuickAccountPhrase("cartao santander limite 20 mil fecha dia 28 vence dia 05");
assert.equal(qCard2.creditLimit, 20000);
assert.equal(qCard2.closingDay, 28);
assert.equal(qCard2.dueDay, 5);
const qAcc1 = parseQuickAccountPhrase("conta caixa cc");
assert.ok(qAcc1);
assert.equal(qAcc1.type, "CHECKING");
assert.equal(qAcc1.icon, "caixa");
assert.equal(qAcc1.name, "Caixa Conta");
const qAcc2 = parseQuickAccountPhrase("conta poupanca inter saldo 5k");
assert.equal(qAcc2.type, "SAVINGS");
assert.equal(qAcc2.icon, "inter");
assert.equal(qAcc2.initialBalance, 5000);
const qBen1 = parseQuickAccountPhrase("vale alimentacao alelo saldo 1200");
assert.ok(qBen1);
assert.equal(qBen1.type, "BENEFIT");
assert.equal(qBen1.icon, "alelo");
assert.equal(qBen1.initialBalance, 1200);
const qBen2 = parseQuickAccountPhrase("vr flash saldo 800");
assert.ok(qBen2);
assert.equal(qBen2.type, "BENEFIT");
assert.equal(qBen2.icon, "flash");
assert.equal(qBen2.initialBalance, 800);
// não pode confundir com lançamentos ou fatura
assert.equal(parseQuickAccountPhrase("mercado 85,90 cartao nubank"), null);
assert.equal(parseQuickAccountPhrase("paguei fatura 1200 nubank"), null);
assert.equal(parseQuickAccountPhrase("uber 24 pix"), null);

// 25. acerto familiar com 3+ membros
const famSettlement = calcSettlement([
  { amount: 300, paidById: "u1", scope: "SHARED", type: "EXPENSE", splits: calcSplits({ mode: "EQUAL", amount: 300, memberIds: ["u1", "u2", "u3"] }) },
], ["u1", "u2", "u3"]);
assert.equal(famSettlement.balances[0].net, 200);
assert.equal(famSettlement.transfers.length, 2);
assert.equal(famSettlement.transfers[0].amount, 100);
assert.equal(famSettlement.transfers[0].to, "u1");

console.log("OK: 25 grupos de testes (parse, criar contas/cartões, parcelas, perguntas, insights unificados, faturas, limite, projeção, reserva, skips, casal/família, dívidas, impostos/DARF, proventos/sync, bola de neve, importação, backup, AES-256, i18n 10 idiomas, regras) passaram.");
