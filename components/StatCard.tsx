import { Wallet, TrendingUp, TrendingDown, PiggyBank } from "lucide-react";

const icons = { default: PiggyBank, green: TrendingUp, red: TrendingDown, blue: Wallet } as const;

export function StatCard({ label, value, tone = "default", hint }: { label: string; value: string; tone?: "default"|"green"|"red"|"blue"; hint?: string }) {
  const toneClass = tone === "green" ? "text-emerald-500" : tone === "red" ? "text-rose-500" : tone === "blue" ? "text-sky-500" : "text-[var(--ink)]";
  const iconWrap = tone === "green" ? "bg-emerald-500/100/10 text-emerald-500" : tone === "red" ? "bg-rose-500/100/10 text-rose-500" : tone === "blue" ? "bg-sky-500/100/10 text-sky-500" : "bg-[var(--accent-soft)] text-[#8aa30d] dark:text-[#D7F120]";
  const Icon = icons[tone];
  return (
    <div className="kpi">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm text-[var(--muted)]">{label}</div>
          <div className={`text-2xl md:text-3xl font-bold mt-2 tracking-tight money ${toneClass}`}>{value}</div>
          {hint && <div className="text-xs text-[var(--muted)] mt-2">{hint}</div>}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconWrap}`}>
          <Icon size={18} />
        </div>
      </div>
    </div>
  );
}
