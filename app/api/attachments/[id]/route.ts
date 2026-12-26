import { NextResponse } from "next/server";
import { getCurrentUser, getHouseholdForUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import fs from "fs";
import path from "path";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const hh = await getHouseholdForUser(user.id);
  if (!hh) return new NextResponse("No household", { status: 400 });
  const att = await prisma.attachment.findFirst({ where: { id: params.id, householdId: hh.id } });
  if (!att) return new NextResponse("Not found", { status: 404 });
  const p = path.join(process.cwd(), "data", "attachments", att.storedName);
  if (!fs.existsSync(p)) return new NextResponse("File missing", { status: 404 });
  const buf = fs.readFileSync(p);
  return new NextResponse(buf, { headers: {
    "Content-Type": att.mime,
    "Content-Disposition": `inline; filename="${encodeURIComponent(att.filename)}"`,
  }});
}
