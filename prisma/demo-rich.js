const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function rand(min,max){ return Math.round((Math.random()*(max-min)+min)*100)/100; }
function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

async function main() {
  const hh = await prisma.household.findFirst({ include: { members: { include: { user: true } } } });
  if (!hh) { console.log('Rode npm run db:seed primeiro.'); return; }
  const [u1, u2] = hh.members;
  if (!u1 || !u2) { console.log('Household precisa de 2 membros.'); return; }

  // clean demo-able tables
  await prisma.transactionSplit.deleteMany({ where: { transaction: { householdId: hh.id } } });
  await prisma.transaction.deleteMany({ where: { householdId: hh.id } });
  await prisma.budget.deleteMany({ where: { householdId: hh.id } });
  await prisma.recurringRule.deleteMany({ where: { householdId: hh.id } });

  // ensure accounts
  const wantedAccounts = [
    { name: 'Carteira', type: 'CASH', initialBalance: 250, color: '#84cc16' },
    { name: 'Nubank', type: 'CHECKING', initialBalance: 2350.75, color: '#7c3aed' },
    { name: 'Itaú', type: 'CHECKING', initialBalance: 4820.10, color: '#f97316' },
    { name: 'Cartão Nubank', type: 'CREDIT_CARD', initialBalance: 0, color: '#8b5cf6' },
    { name: 'Cartão Itaú', type: 'CREDIT_CARD', initialBalance: 0, color: '#ef4444' },
    { name: 'Poupança', type: 'SAVINGS', initialBalance: 12000, color: '#0ea5e9' },
  ];
  for (const a of wantedAccounts) {
    const exists = await prisma.account.findFirst({ where: { householdId: hh.id, name: a.name } });
    if (!exists) await prisma.account.create({ data: { ...a, householdId: hh.id } });
    else await prisma.account.update({ where: { id: exists.id }, data: { initialBalance: a.initialBalance, type: a.type, color: a.color, isActive: true } });
  }
  // deactivate old duplicates named differently? keep
  const accounts = await prisma.account.findMany({ where: { householdId: hh.id, isActive: true } });
  const cats = await prisma.category.findMany({ where: { householdId: hh.id } });
  const acc = (n) => accounts.find(a => a.name.toLowerCase().includes(n.toLowerCase())) || accounts[0];
  const cat = (n) => cats.find(c => c.name.toLowerCase().includes(n.toLowerCase())) || null;

  const now = new Date();
  const y = now.getFullYear(); const m = now.getMonth();
  const d = (day) => new Date(y, m, Math.min(day, 28), 12, 0, 0);
  const dm = (monthOffset, day) => new Date(y, m + monthOffset, Math.min(day,28), 12,0,0);

  const txs = [
    // incomes
    { type:'INCOME', scope:'SHARED', amount:5200, description:'Salário Kleber', date:d(5), account:acc('Itaú'), category:cat('Salário'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'INCOME', scope:'SHARED', amount:3800, description:'Salário Parceira(o)', date:d(5), account:acc('Nubank'), category:cat('Salário'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'INCOME', scope:'PERSONAL', amount:950, description:'Freela site cliente', date:d(18), account:acc('Nubank'), category:cat('Freelance'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'INCOME', scope:'PERSONAL', amount:120, description:'Rendimento poupança', date:d(2), account:acc('Poupança'), category:cat('Rendimentos'), paidBy:u1.userId, splitMode:'EQUAL' },

    // shared expenses
    { type:'EXPENSE', scope:'SHARED', amount:1850, description:'Aluguel', date:d(10), account:acc('Itaú'), category:cat('Moradia'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:420.50, description:'Condomínio', date:d(10), account:acc('Itaú'), category:cat('Moradia'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:189.90, description:'Energia elétrica', date:d(12), account:acc('Nubank'), category:cat('Moradia'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:129.99, description:'Internet fibra', date:d(8), account:acc('Nubank'), category:cat('Assinaturas'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:860.34, description:'Supermercado mensal', date:d(6), account:acc('Cartão Nubank'), category:cat('Mercado'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:215.70, description:'Feira / hortifruti', date:d(14), account:acc('Carteira'), category:cat('Mercado'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:145.00, description:'Açougue', date:d(20), account:acc('Carteira'), category:cat('Mercado'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:98.00, description:'Farmácia', date:d(15), account:acc('Cartão Nubank'), category:cat('Saúde'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:260.00, description:'Plano de saúde (parte casa)', date:d(7), account:acc('Itaú'), category:cat('Saúde'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:320.00, description:'Combustível', date:d(9), account:acc('Cartão Itaú'), category:cat('Transporte'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:78.90, description:'Uber/99', date:d(22), account:acc('Cartão Nubank'), category:cat('Transporte'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:165.00, description:'Jantar fora (casal)', date:d(11), account:acc('Cartão Nubank'), category:cat('Alimentação fora'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:89.00, description:'Lanche fim de semana', date:d(24), account:acc('Carteira'), category:cat('Alimentação fora'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:59.90, description:'Streaming família', date:d(3), account:acc('Cartão Nubank'), category:cat('Assinaturas'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:39.90, description:'Armazenamento nuvem', date:d(4), account:acc('Cartão Itaú'), category:cat('Assinaturas'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:210.00, description:'Manutenção casa (encanador)', date:d(16), account:acc('Itaú'), category:cat('Moradia'), paidBy:u1.userId, splitMode:'EQUAL' },

    // personal expenses
    { type:'EXPENSE', scope:'PERSONAL', amount:79.90, description:'Academia Kleber', date:d(2), account:acc('Nubank'), category:cat('Saúde'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'PERSONAL', amount:55.00, description:'Corte de cabelo', date:d(13), account:acc('Carteira'), category:cat('Pessoal'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'PERSONAL', amount:149.90, description:'Curso online', date:d(17), account:acc('Cartão Itaú'), category:cat('Educação'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'PERSONAL', amount:65.00, description:'Presente amiga (Parceira)', date:d(19), account:acc('Cartão Nubank'), category:cat('Compras'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'PERSONAL', amount:120.00, description:'Roupas', date:d(21), account:acc('Cartão Nubank'), category:cat('Compras'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'PERSONAL', amount:42.00, description:'Café/lanches trabalho', date:d(23), account:acc('Carteira'), category:cat('Alimentação fora'), paidBy:u1.userId, splitMode:'EQUAL' },

    // previous month for history
    { type:'INCOME', scope:'SHARED', amount:5200, description:'Salário Kleber (mês anterior)', date:dm(-1,5), account:acc('Itaú'), category:cat('Salário'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'INCOME', scope:'SHARED', amount:3800, description:'Salário Parceira(o) (mês anterior)', date:dm(-1,5), account:acc('Nubank'), category:cat('Salário'), paidBy:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:1850, description:'Aluguel (mês anterior)', date:dm(-1,10), account:acc('Itaú'), category:cat('Moradia'), paidBy:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:920, description:'Mercado (mês anterior)', date:dm(-1,7), account:acc('Cartão Nubank'), category:cat('Mercado'), paidBy:u2.userId, splitMode:'EQUAL' },
  ];

  for (const it of txs) {
    const tx = await prisma.transaction.create({ data: {
      householdId: hh.id,
      accountId: it.account.id,
      categoryId: it.category?.id || null,
      createdById: u1.userId,
      paidById: it.paidBy,
      type: it.type,
      scope: it.scope,
      amount: it.amount,
      description: it.description,
      date: it.date,
      splitMode: it.splitMode,
      status: 'CONFIRMED',
    }});
    if (it.type === 'EXPENSE' && it.scope === 'SHARED') {
      const half = +(it.amount/2).toFixed(2);
      const other = +(it.amount - half).toFixed(2);
      await prisma.transactionSplit.createMany({ data: [
        { transactionId: tx.id, userId: u1.userId, amount: half },
        { transactionId: tx.id, userId: u2.userId, amount: other },
      ]});
    }
  }

  // budgets for current month
  const month = `${y}-${String(m+1).padStart(2,'0')}`;
  const budgetDefs = [
    ['Moradia', 2800], ['Mercado', 1400], ['Alimentação fora', 500], ['Transporte', 500],
    ['Saúde', 500], ['Assinaturas', 250], ['Lazer', 300], ['Compras', 400], ['Educação', 200], ['Pessoal', 200]
  ];
  for (const [name, limit] of budgetDefs) {
    const c = cat(name);
    if (!c) continue;
    await prisma.budget.upsert({
      where: { householdId_categoryId_month: { householdId: hh.id, categoryId: c.id, month } },
      update: { limit },
      create: { householdId: hh.id, categoryId: c.id, month, limit },
    });
  }

  // recurring
  const recurring = [
    { description:'Aluguel', type:'EXPENSE', scope:'SHARED', amount:1850, dayOfMonth:10, account:acc('Itaú'), category:cat('Moradia') },
    { description:'Internet', type:'EXPENSE', scope:'SHARED', amount:129.99, dayOfMonth:8, account:acc('Nubank'), category:cat('Assinaturas') },
    { description:'Energia', type:'EXPENSE', scope:'SHARED', amount:190, dayOfMonth:12, account:acc('Nubank'), category:cat('Moradia') },
    { description:'Streaming', type:'EXPENSE', scope:'SHARED', amount:59.90, dayOfMonth:3, account:acc('Cartão Nubank'), category:cat('Assinaturas') },
    { description:'Salário Kleber', type:'INCOME', scope:'SHARED', amount:5200, dayOfMonth:5, account:acc('Itaú'), category:cat('Salário') },
    { description:'Salário Parceira(o)', type:'INCOME', scope:'SHARED', amount:3800, dayOfMonth:5, account:acc('Nubank'), category:cat('Salário') },
  ];
  for (const r of recurring) {
    await prisma.recurringRule.create({ data: { householdId: hh.id, accountId: r.account.id, categoryId: r.category?.id || null, type:r.type, scope:r.scope, amount:r.amount, description:r.description, dayOfMonth:r.dayOfMonth, active:true } });
  }

  const total = await prisma.transaction.count({ where: { householdId: hh.id } });
  console.log(`Demo rica criada. Transações: ${total}. Contas: ${accounts.length}. Orçamentos: ${budgetDefs.length}. Recorrentes: ${recurring.length}.`);
}

main().catch(e=>{console.error(e); process.exit(1)}).finally(()=>prisma.$disconnect());
