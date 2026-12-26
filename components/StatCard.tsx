export function StatCard({ label, value, tone = "default", hint }: { label: string; value: string; tone?: "default"|"green"|"red"|"blue"; hint?: string }) {
  const toneClass = tone === "green" ? "text-emerald-700" : tone === "red" ? "text-rose-700" : tone === "blue" ? "text-sky-700" : "text-stone-900";
  return (
    <div className="card p-5">
      <div className="text-sm text-stone-500">{label}</div>
      <div className={`text-2xl font-bold mt-1 money ${toneClass}`}>{value}</div>
      {hint && <div className="text-xs text-stone-400 mt-2">{hint}</div>}
    </div>
  );
}
