const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.household.findFirst();
  if (existing) { console.log('Seed já aplicado.'); return; }
  const passwordHash = await bcrypt.hash(process.env.KASH_SEED_PASSWORD || 'Kash@Local2026!', 10);
  const user1 = await prisma.user.create({ data: { name: 'Alex Silva', email: 'demo@kash.local', passwordHash, role: 'ADMIN' } });
  const user2 = await prisma.user.create({ data: { name: 'Parceira(o)', email: 'casal@local', passwordHash, role: 'MEMBER' } });
  const household = await prisma.household.create({ data: { name: 'Casa' } });
  await prisma.householdMember.createMany({ data: [
    { householdId: household.id, userId: user1.id, role: 'ADMIN' },
    { householdId: household.id, userId: user2.id, role: 'MEMBER' },
  ]});
  const cats = [
    { name: 'Salário', type: 'INCOME', color: '#16a34a', icon: 'wallet' },
    { name: 'Freelance', type: 'INCOME', color: '#22c55e', icon: 'briefcase' },
    { name: 'Rendimentos', type: 'INCOME', color: '#10b981', icon: 'trending-up' },
    { name: 'Moradia', type: 'EXPENSE', color: '#ef4444', icon: 'home' },
    { name: 'Mercado', type: 'EXPENSE', color: '#f97316', icon: 'shopping-cart' },
    { name: 'Alimentação fora', type: 'EXPENSE', color: '#f59e0b', icon: 'utensils' },
    { name: 'Transporte', type: 'EXPENSE', color: '#3b82f6', icon: 'car' },
    { name: 'Saúde', type: 'EXPENSE', color: '#06b6d4', icon: 'heart' },
    { name: 'Assinaturas', type: 'EXPENSE', color: '#8b5cf6', icon: 'repeat' },
    { name: 'Lazer', type: 'EXPENSE', color: '#ec4899', icon: 'sparkles' },
    { name: 'Compras', type: 'EXPENSE', color: '#64748b', icon: 'bag' },
    { name: 'Impostos/Taxas', type: 'EXPENSE', color: '#78716c', icon: 'receipt' },
    { name: 'Outros', type: 'EXPENSE', color: '#94a3b8', icon: 'circle' },
  ];
  for (const c of cats) await prisma.category.create({ data: { ...c, householdId: household.id, isDefault: true } });
  await prisma.account.createMany({ data: [
    { householdId: household.id, name: 'Carteira', type: 'CASH', initialBalance: 0, color: '#84cc16' },
    { householdId: household.id, name: 'Banco principal', type: 'CHECKING', initialBalance: 0, color: '#1f9d6a' },
    { householdId: household.id, name: 'Cartão de crédito', type: 'CREDIT_CARD', initialBalance: 0, color: '#ef4444' },
  ]});
  console.log('Seed ok. Login: demo@kash.local / ' + (process.env.KASH_SEED_PASSWORD || 'Kash@Local2026!') + ' (troque depois em Configurações).');
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
