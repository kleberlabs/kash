import { loginAction } from "./actions";
import { Landmark, Shield, Database, TrendingUp } from "lucide-react";

export default function LoginPage() {
  return (
    <main className="min-h-screen grid lg:grid-cols-2 p-4 md:p-6 gap-6">
      <div className="hidden lg:flex rounded-3xl bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-500 text-white p-10 flex-col justify-between shadow-soft overflow-hidden relative">
        <div className="absolute inset-0 opacity-20" style={{backgroundImage:"radial-gradient(circle at 1px 1px, white 1px, transparent 0)", backgroundSize:"28px 28px"}} />
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
              <Landmark size={22} />
            </div>
            <div>
              <div className="text-xs font-semibold tracking-[0.2em] uppercase text-emerald-100">Kash</div>
              <div className="text-xl font-bold">Finanças pessoais</div>
            </div>
          </div>
          <h1 className="text-4xl font-bold leading-tight mt-16 max-w-md">Seu controle financeiro, simples e no seu computador.</h1>
          <p className="text-emerald-50/90 mt-4 max-w-lg text-base">Acompanhe contas, transações, orçamento, metas e recorrências com um sistema local-first — rápido, privado e sem nuvem obrigatória.</p>
        </div>
        <div className="relative grid grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white/10 backdrop-blur p-4">
            <Database size={18} className="text-emerald-100" />
            <div className="text-sm font-semibold mt-3">Local-first</div>
            <div className="text-xs text-emerald-100 mt-1">Dados no seu PC</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur p-4">
            <Shield size={18} className="text-emerald-100" />
            <div className="text-sm font-semibold mt-3">Privado</div>
            <div className="text-xs text-emerald-100 mt-1">Login local e backup</div>
          </div>
          <div className="rounded-2xl bg-white/10 backdrop-blur p-4">
            <TrendingUp size={18} className="text-emerald-100" />
            <div className="text-sm font-semibold mt-3">Clareza</div>
            <div className="text-xs text-emerald-100 mt-1">Mês, metas e orçamento</div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-11 h-11 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-soft"><Landmark size={20} /></div>
            <div>
              <div className="text-xs font-semibold tracking-[0.18em] text-brand-700 uppercase">Kash</div>
              <div className="text-lg font-bold">Finanças pessoais</div>
            </div>
          </div>
          <div className="card p-8 md:p-10 shadow-soft">
            <div className="mb-8">
              <div className="text-sm font-semibold text-brand-700">Bem-vindo</div>
              <h2 className="text-3xl font-bold mt-2 tracking-tight text-ink">Entrar no Kash</h2>
              <p className="text-sm text-stone-500 mt-2">Acesse seu painel financeiro local.</p>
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
            <div className="mt-6 p-4 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-500">
              <span className="font-medium text-stone-700">Seed padrão:</span> <code>kleber@local</code> / <code>123456</code>. Troque em Configurações.
            </div>
          </div>
          <p className="text-xs text-stone-400 mt-4 text-center">Local-first • Linux Mint • seus dados ficam em <code>prisma/dev.db</code></p>
        </div>
      </div>
    </main>
  );
}
