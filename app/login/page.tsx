import { loginAction } from "./actions";

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-stone-100">
      <div className="card w-full max-w-md p-8">
        <div className="mb-6">
          <div className="text-sm font-semibold text-brand-700">Kash</div>
          <h1 className="text-2xl font-bold mt-1">Entrar</h1>
          <p className="text-sm text-stone-500 mt-2">Finanças pessoais e de casal. Local no seu Linux.</p>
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
          <button className="btn-primary w-full justify-center" type="submit">Entrar</button>
        </form>
        <p className="text-xs text-stone-500 mt-4">Seed padrão: <code>kleber@local</code> / <code>123456</code>. Troque depois.</p>
      </div>
    </main>
  );
}
