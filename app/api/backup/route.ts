import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { makeBackup } from "@/lib/backup";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  try {
    const { out } = makeBackup();
    return NextResponse.json({ ok: true, path: out });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message || "Erro" }, { status: 500 });
  }
}
