"use client";

export type TickerItem = {
  ticker: string;
  price: number;
  changePct: number;
};

export function TickerTape({ items }: { items: TickerItem[] }) {
  if (!items.length) return null;
  return (
    <div className="card px-4 py-2.5 mb-6 overflow-x-auto">
      <div className="flex items-center gap-4 min-w-max text-xs">
        <div className="flex items-center gap-3 pr-4 border-r border-[var(--line)] text-[var(--muted)]">
          <span>CDI ref. <strong className="text-[var(--ink)]">10,5% a.a.</strong></span>
          <span>IPCA ref. <strong className="text-[var(--ink)]">4,5% a.a.</strong></span>
        </div>
        {items.map(it => {
          const up = it.changePct >= 0;
          return (
            <div key={it.ticker} className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[var(--card2)] border border-[var(--line)]">
              <span className="font-bold text-[var(--ink)]">{it.ticker}</span>
              <span className="money text-[var(--ink2)]">{it.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
              <span className={`font-semibold money ${up ? "text-emerald-500" : "text-rose-500"}`}>
                {up ? "+" : ""}{it.changePct.toFixed(1)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
