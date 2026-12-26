import { Wallet, TrendingUp, TrendingDown, PiggyBank } from "lucide-react";

const icons = {
  default: PiggyBank,
  green: TrendingUp,
  red: TrendingDown,
  blue: Wallet,
} as const;

export function StatCard({ label, value, tone = "default", hint }: { label: string; value: string; tone?: "default"|"green"|"red"|"blue"; hint?: string }) {
  const toneClass = tone === "green" ? "text-emerald-700" : tone === "red" ? "text-rose-700" : tone === "blue" ? "text-sky-700" : "text-stone-900";
  const iconWrap = tone === "green" ? "bg-emerald-50 text-emerald-600" : tone === "red" ? "bg-rose-50 text-rose-600" : tone === "blue" ? "bg-sky-50 text-sky-600" : "bg-stone-100 text-stone-600";
  const Icon = icons[tone];
  return (
    <div className="kpi">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm text-stone-500">{label}</div>
          <div className={`text-2xl md:text-3xl font-bold mt-2 tracking-tight money ${toneClass}`}>{value}</div>
          {hint && <div className="text-xs text-stone-400 mt-2">{hint}</div>}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconWrap}`}>
          <Icon size={18} />
        </div>
      </div>
    </div>
  );
}
