import { prisma } from "./db";

const CDI_ANUAL = 0.105; // ~10,5% a.a. (referência local, ajustável)

export async function makeSnapshot(householdId: string, date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
  const assets = await prisma.investmentAsset.findMany({ where: { householdId } });
  const totalValue = assets.reduce((s, a) => s + a.quantity * a.currentPrice, 0);
  const totalInvested = assets.reduce((s, a) => s + a.quantity * a.avgPrice, 0);
  const first = await prisma.investmentSnapshot.findFirst({ where: { householdId }, orderBy: { date: "asc" } });
  const years = first ? (Date.now() - new Date(first.date).getTime()) / (1000 * 3600 * 24 * 365) : 0;
  const cdiAccum = totalInvested * (Math.pow(1 + CDI_ANUAL, Math.max(0, years)) - 1);
  return prisma.investmentSnapshot.upsert({
    where: { householdId_date: { householdId, date: d } },
    update: { totalValue, totalInvested, cdiAccum },
    create: { householdId, date: d, totalValue, totalInvested, cdiAccum },
  });
}
