import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { normText } from "@/lib/categorize";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const q = normText(new URL(req.url).searchParams.get("q") || "");
  if (q.length < 2) return NextResponse.json({ transactions: [], accounts: [], categories: [], assets: [] });
  const [transactions, accounts, categories, assets] = await Promise.all([
    prisma.transaction.findMany({ where: { householdId: hh.id }, include: { category: true, account: true }, orderBy: { date: "desc" }, take: 200 }),
    prisma.account.findMany({ where: { householdId: hh.id } }),
    prisma.category.findMany({ where: { householdId: hh.id } }),
    prisma.investmentAsset.findMany({ where: { householdId: hh.id } }),
  ]);
  const match = (s: string) => normText(s).includes(q);
  return NextResponse.json({
    transactions: transactions.filter(t => match(`${t.description} ${t.account.name} ${t.category?.name||""} ${t.tags||""}`)).slice(0, 8).map(t => ({ id: t.id, label: t.description, sub: `${new Date(t.date).toLocaleDateString("pt-BR")} • ${t.account.name} • R$ ${t.amount.toFixed(2)}`, href: `/transactions?edit=${t.id}&month=${new Date(t.date).toISOString().slice(0,7)}` })),
    accounts: accounts.filter(a => match(`${a.name} ${a.type}`)).slice(0, 5).map(a => ({ id: a.id, label: a.name, sub: a.type, href: "/accounts" })),
    categories: categories.filter(c => match(c.name)).slice(0, 5).map(c => ({ id: c.id, label: c.name, sub: c.type, href: "/categories" })),
    assets: assets.filter(a => match(`${a.ticker} ${a.name}`)).slice(0, 5).map(a => ({ id: a.id, label: a.ticker, sub: a.name, href: "/investments" })),
  });
}
