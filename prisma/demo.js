const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const hh = await prisma.household.findFirst({ include: { members: true } });
  if (!hh) { console.log('Rode npm run db:seed primeiro.'); return; }
  const existing = await prisma.transaction.count({ where: { householdId: hh.id } });
  if (existing > 0) { console.log('Já existem transações. Demo não aplicado.'); return; }
  const accounts = await prisma.account.findMany({ where: { householdId: hh.id } });
  const cats = await prisma.category.findMany({ where: { householdId: hh.id } });
  const [u1, u2] = hh.members;
  const acc = (name) => accounts.find(a => a.name.includes(name))?.id || accounts[0].id;
  const cat = (name) => cats.find(c => c.name.includes(name))?.id || null;
  const now = new Date();
  const d = (day) => new Date(now.getFullYear(), now.getMonth(), Math.min(day, 28));
  const items = [
    { type:'INCOME', scope:'SHARED', amount:4500, description:'Salário Kleber', date:d(5), accountId:acc('Banco'), categoryId:cat('Salário'), paidById:u1.userId, splitMode:'EQUAL' },
    { type:'INCOME', scope:'SHARED', amount:3200, description:'Salário Parceira(o)', date:d(5), accountId:acc('Banco'), categoryId:cat('Salário'), paidById:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:1800, description:'Aluguel', date:d(10), accountId:acc('Banco'), categoryId:cat('Moradia'), paidById:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:650, description:'Mercado do mês', date:d(8), accountId:acc('Cartão'), categoryId:cat('Mercado'), paidById:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:220, description:'Internet + luz', date:d(12), accountId:acc('Banco'), categoryId:cat('Moradia'), paidById:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'PERSONAL', amount:89.9, description:'Assinatura streaming', date:d(3), accountId:acc('Cartão'), categoryId:cat('Assinaturas'), paidById:u1.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'SHARED', amount:140, description:'Farmácia', date:d(15), accountId:acc('Carteira'), categoryId:cat('Saúde'), paidById:u2.userId, splitMode:'EQUAL' },
    { type:'EXPENSE', scope:'PERSONAL', amount:75, description:'Lanche', date:d(18), accountId:acc('Carteira'), categoryId:cat('Alimentação'), paidById:u1.userId, splitMode:'EQUAL' },
  ];
  for (const it of items) {
    const tx = await prisma.transaction.create({ data: { ...it, householdId: hh.id, createdById: u1.userId, status:'CONFIRMED' } });
    if (it.type==='EXPENSE' && it.scope==='SHARED') {
      const half = +(it.amount/2).toFixed(2);
      const other = +(it.amount - half).toFixed(2);
      await prisma.transactionSplit.createMany({ data: [
        { transactionId: tx.id, userId: u1.userId, amount: half },
        { transactionId: tx.id, userId: u2.userId, amount: other },
      ]});
    }
  }
  console.log('Dados de exemplo criados.');
}
main().catch(e=>{console.error(e);process.exit(1)}).finally(()=>prisma.$disconnect());
