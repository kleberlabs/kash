import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return NextResponse.json({ ok: false, error: "Household não encontrado." }, { status: 400 });

  const [
    accounts,
    categories,
    transactions,
    budgets,
    recurring,
    recurringSkips,
    goals,
    debts,
    investments,
    investmentMovements,
    categoryRules,
  ] = await Promise.all([
    prisma.account.findMany({ where: { householdId: hh.id }, orderBy: { createdAt: "asc" } }),
    prisma.category.findMany({ where: { householdId: hh.id }, orderBy: { name: "asc" } }),
    prisma.transaction.findMany({ where: { householdId: hh.id }, include: { splits: true }, orderBy: { date: "asc" } }),
    prisma.budget.findMany({ where: { householdId: hh.id }, orderBy: { month: "asc" } }),
    prisma.recurringRule.findMany({ where: { householdId: hh.id }, orderBy: { dayOfMonth: "asc" } }),
    prisma.recurringSkip.findMany({ where: { householdId: hh.id }, orderBy: { month: "asc" } }),
    prisma.goal.findMany({ where: { householdId: hh.id }, orderBy: { createdAt: "asc" } }),
    prisma.debt.findMany({ where: { householdId: hh.id }, orderBy: { createdAt: "asc" } }),
    prisma.investmentAsset.findMany({ where: { householdId: hh.id }, orderBy: { ticker: "asc" } }),
    prisma.investmentMovement.findMany({ where: { householdId: hh.id }, orderBy: { date: "asc" } }),
    prisma.categoryRule.findMany({ where: { householdId: hh.id }, orderBy: { keyword: "asc" } }),
  ]);

  const payload = {
    schemaVersion: 1,
    app: "Kash",
    exportedAt: new Date().toISOString(),
    household: { id: hh.id, name: hh.name },
    accounts,
    categories,
    transactions,
    budgets,
    recurring,
    recurringSkips,
    goals,
    debts,
    investments,
    investmentMovements,
    categoryRules,
  };

  const dateStamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="kash-export-${dateStamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
