import fs from "fs";
import path from "path";
import assert from "assert";
import ts from "typescript";

const cache = {};
function loadTs(file) {
  const full = path.resolve("lib", file.endsWith(".ts") ? file : file + ".ts");
  if (cache[full]) return cache[full].exports;
  const mod = { exports: {} };
  cache[full] = mod;
  const src = fs.readFileSync(full, "utf8");
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const fn = new Function("require", "module", "exports", out);
  fn((req) => {
    if (req === "./db") return { prisma: {} };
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

console.log("OK: 10 grupos de testes (parse, parcelas, perguntas, insights, faturas, projeção, regras) passaram.");
