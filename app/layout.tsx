import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kash — Finanças pessoais e de casal",
  description: "Controle financeiro local-first para Linux",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
