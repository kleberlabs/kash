import { bankByKey, guessBank } from "@/lib/banks";
import { Wallet, Landmark, CreditCard, Banknote, PiggyBank } from "lucide-react";

export function AccountLogo({ icon, name, size = "md" }: { icon?: string | null; name: string; size?: "sm" | "md" | "lg" }) {
  const bank = bankByKey(icon) || guessBank(name);
  const dim = size === "lg" ? "w-12 h-12" : size === "sm" ? "w-8 h-8" : "w-10 h-10";
  if (!bank) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/banks/${bank.key}.svg?v=2`} alt={bank.name} title={bank.name} className={`${dim} rounded-xl object-cover shrink-0 ring-1 ring-white/20`} />
  );
}

export function AccountAvatar({ name, icon, color, type, size = "md" }: { name: string; icon?: string | null; color?: string | null; type?: string; size?: "sm" | "md" | "lg" }) {
  const bank = bankByKey(icon) || guessBank(name);
  const bg = bank?.color || color || "#6b7a74";
  const fg = bank?.text || "#fff";
  const dim = size === "lg" ? "w-12 h-12 text-base rounded-2xl" : size === "sm" ? "w-8 h-8 text-[10px] rounded-lg" : "w-10 h-10 text-xs rounded-xl";
  const Generic = type === "CREDIT_CARD" ? CreditCard : type === "CASH" ? Banknote : (type === "SAVINGS" || type === "INVESTMENT") ? PiggyBank : type === "CHECKING" ? Landmark : Wallet;
  return (
    <div className={`${dim} flex items-center justify-center font-bold shrink-0 shadow-sm`} style={{ backgroundColor: bg, color: fg }} title={name}>
      {bank ? <AccountLogo icon={bank.key} name={name} size={size} /> : <Generic size={size === "lg" ? 20 : 16} />}
    </div>
  );
}
