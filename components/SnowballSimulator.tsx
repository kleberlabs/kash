"use client";
import { useMemo, useState } from "react";
import { simulateSnowball } from "@/lib/investments";
import { Sparkles } from "lucide-react";

function fmtBRL(n: number) {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function SnowballSimulator({ initialValue }: { initialValue: number }) {
  const [initial, setInitial] = useState(Math.round(initialValue) || 10000);
  const [monthly, setMonthly] = useState(500);
  const [yieldPct, setYieldPct] = useState(8);
  const [growthPct, setGrowthPct] = useState(5);

  const points = useMemo(
    () =>
      simulateSnowball({
        initialAmount: initial,
        monthlyContribution: monthly,
        annualYieldPct: yieldPct,
        annualGrowthPct: growthPct,
        yearsList: [5, 10, 15, 20],
      }),
    [initial, monthly, yieldPct, growthPct]
  );

  return (
    <div className="card p-5 mb-6">
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120] flex items-center justify-center">
            <Sparkles size={18} />
          </div>
          <div>
            <h2 className="font-semibold text-[var(--ink)]">Simulador — Efeito Bola de Neve</h2>
            <p className="text-xs text-[var(--muted)]">Projeção reinvestindo proventos + aporte mensal em 5, 10, 15 e 20 anos.</p>
          </div>
        </div>
        <span className="pill text-[11px]">Simulação educativa</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div>
          <label className="label text-xs">Patrimônio inicial (R$)</label>
          <input type="number" step="100" min="0" value={initial} onChange={e => setInitial(Number(e.target.value) || 0)} className="input money" />
        </div>
        <div>
          <label className="label text-xs">Aporte mensal (R$)</label>
          <input type="number" step="50" min="0" value={monthly} onChange={e => setMonthly(Number(e.target.value) || 0)} className="input money" />
        </div>
        <div>
          <label className="label text-xs">Dividend Yield (% a.a.)</label>
          <input type="number" step="0.5" min="0" max="30" value={yieldPct} onChange={e => setYieldPct(Number(e.target.value) || 0)} className="input money" />
        </div>
        <div>
          <label className="label text-xs">Valorização (% a.a.)</label>
          <input type="number" step="0.5" min="0" max="30" value={growthPct} onChange={e => setGrowthPct(Number(e.target.value) || 0)} className="input money" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {points.map(p => (
          <div key={p.years} className="rounded-2xl border border-[var(--line)] bg-[var(--card2)] p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">{p.years} anos</div>
            <div className="text-xl font-bold mt-1.5 text-[var(--ink)] money">{fmtBRL(p.finalValue)}</div>
            <div className="mt-2 pt-2 border-t border-[var(--line)] text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Renda passiva/mês</span>
                <span className="font-semibold text-emerald-500 money">{fmtBRL(p.monthlyPassiveIncome)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Aportado</span>
                <span className="text-[var(--ink2)] money">{fmtBRL(p.totalContributed)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">Juros + proventos</span>
                <span className="text-[#8aa30d] dark:text-[#D7F120] money">+ {fmtBRL(p.totalGain)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-[var(--muted)] mt-3">
        Conta composta simplificada para planejamento pessoal; não considera inflação futura nem constitui recomendação de investimento.
      </p>
    </div>
  );
}
