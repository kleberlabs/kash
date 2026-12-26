import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fetchQuotes } from "@/lib/quotes";
import { makeSnapshot } from "@/lib/snapshots";
import { revalidatePath } from "next/cache";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const assets = await prisma.investmentAsset.findMany({ where: { householdId: hh.id } });
  const { quotes, failed, at } = await fetchQuotes(assets);
  let updated = 0;
  for (const a of assets) {
    const q = quotes[a.ticker];
    if (!q) continue;
    await prisma.investmentAsset.update({ where: { id: a.id }, data: { currentPrice: q.price } });
    updated++;
  }
  await makeSnapshot(hh.id);
  revalidatePath("/investments"); revalidatePath("/dashboard");
  return NextResponse.json({ ok: true, updated, failed, at, quotes });
}
