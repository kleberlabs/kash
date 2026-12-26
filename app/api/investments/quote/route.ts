import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fetchQuotes } from "@/lib/quotes";
import { revalidatePath } from "next/cache";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const assets = await prisma.investmentAsset.findMany({ where: { householdId: hh.id }, select: { ticker: true, kind: true } });
  const { quotes, failed, at } = await fetchQuotes(assets);

  const save = new URL(req.url).searchParams.get("save") === "1";
  let updated = 0;
  if (save) {
    for (const [ticker, q] of Object.entries(quotes)) {
      const r = await prisma.investmentAsset.updateMany({ where: { householdId: hh.id, ticker }, data: { currentPrice: q.price } });
      updated += r.count;
    }
    if (updated > 0) revalidatePath("/investments");
  }
  return NextResponse.json({ ok: true, quotes, failed, updated, at });
}
