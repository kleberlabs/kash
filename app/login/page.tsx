import { loginAction } from "./actions";
import { Shield, Database, TrendingUp } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

export default function LoginPage() {
  return (
    <main className="min-h-screen grid lg:grid-cols-2 p-4 md:p-6 gap-6">
      <div className="hidden lg:flex rounded-3xl bg-[#121614] text-white p-10 flex-col justify-between shadow-soft overflow-hidden relative border border-[#242a28]">
        <div className="absolute inset-0 opacity-40" style={{backgroundImage:"radial-gradient(circle at 1px 1px, rgba(215,241,32,0.25) 1px, transparent 0)", backgroundSize:"28px 28px"}} />
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full" style={{background:"radial-gradient(circle, rgba(215,241,32,0.35), transparent 65%)"}} />
        <div className="relative">
          <div className="flex items-center gap-3">
            <BrandMark className="w-12 h-12" />
            <div>
              <div className="text-xs font-semibold tracking-[0.2em] uppercase text-[#cdd6d1]">Kash</div>
              <div className="text-xl font-bold">Finanças pessoais</div>
            </div>
          </div>
          <p className="mt-16 text-sm font-medium text-[#D7F120] tracking-wide">LOCAL-FIRST • SEM NUVEM</p>
          <h1 className="text-4xl font-bold leading-tight mt-3 max-w-md">Seu controle financeiro, com a sua cara.</h1>
          <p className="text-[#b7c2bd] mt-4 max-w-lg text-base">Contas, transações, orçamento, metas e recorrências — rápido, privado e salvo no seu computador.</p>
        </div>
        <div className="relative grid grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[var(--card)]/5 backdrop-blur p-4 border border-white/10">
            <Database size={18} className="text-[#D7F120]" />
            <div className="text-sm font-semibold mt-3">Local-first</div>
            <div className="text-xs text-[#b7c2bd] mt-1">Dados no seu PC</div>
          </div>
          <div className="rounded-2xl bg-[var(--card)]/5 backdrop-blur p-4 border border-white/10">
            <Shield size={18} className="text-[#D7F120]" />
            <div className="text-sm font-semibold mt-3">Privado</div>
            <div className="text-xs text-[#b7c2bd] mt-1">Login local e backup</div>
          </div>
          <div className="rounded-2xl bg-[var(--card)]/5 backdrop-blur p-4 border border-white/10">
            <TrendingUp size={18} className="text-[#D7F120]" />
            <div className="text-sm font-semibold mt-3">Clareza</div>
            <div className="text-xs text-[#b7c2bd] mt-1">Mês, metas e orçamento</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <BrandMark className="w-11 h-11" />
            <div>
              <div className="text-xs font-semibold tracking-[0.18em] text-[var(--muted)] uppercase">Kash</div>
              <div className="text-lg font-bold text-[var(--ink)]">Finanças pessoais</div>
            </div>
          </div>
          <div className="card p-8 md:p-10 shadow-soft">
            <div className="mb-8">
              <div className="text-sm font-semibold text-[#8aa30d] dark:text-[#D7F120]">Bem-vindo</div>
              <h2 className="text-3xl font-bold mt-2 tracking-tight text-[var(--ink)]">Entrar no Kash</h2>
              <p className="text-sm text-[var(--muted)] mt-2">Acesse seu painel financeiro local.</p>
            </div>
            <form action={loginAction} className="space-y-4">
              <div>
                <label className="label">E-mail</label>
                <input name="email" type="email" className="input" defaultValue="kleber@local" required />
              </div>
              <div>
                <label className="label">Senha</label>
                <input name="password" type="password" className="input" defaultValue="123456" required />
              </div>
              <button className="btn-primary w-full justify-center !py-3 mt-2" type="submit">Entrar no painel</button>
            </form>
            <div className="mt-6 p-4 rounded-xl bg-[var(--card2)] border border-[var(--line)] text-xs text-[var(--muted)]">
              <span className="font-medium text-[var(--ink)]">Seed padrão:</span> <code>kleber@local</code> / <code>123456</code>. Troque em Configurações.
            </div>
          </div>
          <p className="text-xs text-[var(--muted)] mt-4 text-center">Local-first • Linux Mint • seus dados ficam em <code>prisma/dev.db</code></p>
        </div>
      </div>
    </main>
  );
}
