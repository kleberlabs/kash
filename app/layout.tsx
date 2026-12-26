import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";

const font = DM_Sans({ subsets: ["latin"], variable: "--font-sans", weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Kash — Seu dinheiro, sob seu controle.",
  description: "Controle financeiro local-first para Linux, Windows, macOS e PWA",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/logo.svg", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "Kash", statusBarStyle: "black-translucent" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={font.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{__html:`(function(){try{var t=localStorage.getItem('kash-theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);var a=localStorage.getItem('kash-accent');if(a){document.documentElement.dataset.accent=a;}if(localStorage.getItem('kash-privacy')==='1'){document.documentElement.dataset.privacy='1';}}catch(e){}})();`}} />
      </head>
      <body className="font-[family-name:var(--font-sans)] antialiased">{children}</body>
    </html>
  );
}
