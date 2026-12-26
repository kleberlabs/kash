import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fetchDividendsForTicker } from "@/lib/dividendsSync";
import { revalidatePath } from "next/cache";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return NextResponse.json({ ok: false, error: "Household não encontrado." }, { status: 400 });

  const token = process.env.BRAPI_TOKEN || "";
  const assets = await prisma.investmentAsset.findMany({
    where: {
      householdId: hh.id,
      kind: { in: ["STOCK", "FII", "ETF"] },
      quantity: { gt: 0 },
    },
  });

  let synced = 0;
  let updatedAssets = 0;
  const failed: string[] = [];

  for (const a of assets) {
    try {
      const items = await fetchDividendsForTicker(a.ticker, a.quantity, token || undefined);
      if (items.length > 0) updatedAssets++;
      for (const it of items) {
        const existing = await prisma.scheduledDividend.findUnique({
          where: { assetId_payDate_kind: { assetId: a.id, payDate: it.payDate, kind: it.kind } },
        });
        if (existing && existing.status === "RECEIVED") continue;
        await prisma.scheduledDividend.upsert({
          where: { assetId_payDate_kind: { assetId: a.id, payDate: it.payDate, kind: it.kind } },
          update: {
            exDate: it.exDate,
            perShare: it.perShare,
            estimatedTotal: it.estimatedTotal,
            source: it.source,
          },
          create: {
            householdId: hh.id,
            assetId: a.id,
            ticker: a.ticker,
            kind: it.kind,
            exDate: it.exDate,
            payDate: it.payDate,
            perShare: it.perShare,
            estimatedTotal: it.estimatedTotal,
            status: "SCHEDULED",
            source: it.source,
          },
        });
        synced++;
      }
    } catch {
      failed.push(a.ticker);
    }
  }

  revalidatePath("/investments");
  revalidatePath("/dashboard");
  revalidatePath("/widget");

  return NextResponse.json({
    ok: true,
    synced,
    updatedAssets,
    failed,
    hasToken: Boolean(token),
  });
}
