import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseQuickPhrase } from "@/lib/quickAdd";
import { revalidatePath } from "next/cache";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const body = await req.json();
  const phrase = String(body.phrase || "");
  const [categories, accounts] = await Promise.all([
    prisma.category.findMany({ where: { householdId: hh.id }, select: { id: true, name: true, type: true } }),
    prisma.account.findMany({ where: { householdId: hh.id, isActive: true }, select: { id: true, name: true } }),
  ]);
  const parsed = parseQuickPhrase(phrase, { categories, accounts });
  if (!parsed) return NextResponse.json({ ok: false, error: "Não entendi. Tente: 'mercado 85,90 cartão' ou 'salário 3500'." });
  const accountId = parsed.accountId || accounts[0]?.id;
  if (!accountId) return NextResponse.json({ ok: false, error: "Nenhuma conta cadastrada." });
  await prisma.transaction.create({
    data: {
      householdId: hh.id,
      accountId,
      categoryId: parsed.type === "TRANSFER" ? null : (parsed.categoryId || null),
      createdById: user.id,
      paidById: user.id,
      type: parsed.type,
      scope: "PERSONAL",
      amount: parsed.amount,
      description: parsed.description,
      date: parsed.date,
      splitMode: "EQUAL",
    },
  });
  revalidatePath("/transactions"); revalidatePath("/dashboard"); revalidatePath("/budgets");
  return NextResponse.json({ ok: true, parsed: { ...parsed, accountId } });
}
