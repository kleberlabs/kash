import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const txs = await prisma.transaction.findMany({ where: { householdId: hh.id }, include: { account: true, category: true, paidBy: true }, orderBy: { date: "desc" } });
  const header = ["data","tipo","descricao","valor","conta","categoria","escopo","quem_pagou","status"]; 
  const rows = txs.map(t => [t.date.toISOString().slice(0,10), t.type, t.description, String(t.amount).replace('.',','), t.account.name, t.category?.name||"", t.scope, t.paidBy?.name||"", t.status]);
  const csv = [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(';')).join('\n');
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=transacoes-kash.csv" } });
}
