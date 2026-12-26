import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const body = await req.json();
  const price = Number(body.price);
  const ticker = String(body.ticker || "BTC").toUpperCase();
  if (!price || price <= 0) return NextResponse.json({ ok:false, error:"Preço inválido." });
  const res = await prisma.investmentAsset.updateMany({ where: { householdId: hh.id, ticker }, data: { currentPrice: price } });
  revalidatePath("/investments"); revalidatePath("/dashboard");
  return NextResponse.json({ ok:true, updated: res.count });
}
