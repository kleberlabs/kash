"use server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { verifyPassword, createSession } from "@/lib/auth";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") || "").toLowerCase().trim();
  const password = String(formData.get("password") || "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) redirect("/login?error=1");
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) redirect("/login?error=1");
  await createSession(user.id);
  redirect("/dashboard");
}
