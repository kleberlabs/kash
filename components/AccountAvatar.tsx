import { bankByKey, guessBank } from "@/lib/banks";
import { Wallet, Landmark, CreditCard, Banknote, PiggyBank } from "lucide-react";

export function AccountAvatar({ name, icon, color, type, size = "md" }: { name: string; icon?: string | null; color?: string | null; type?: string; size?: "sm"|"md"|"lg" }) {
  const bank = bankByKey(icon) || guessBank(name);
  const bg = bank?.color || color || "#6b7a74";
  const fg = bank?.text || "#fff";
  const dim = size === "lg" ? "w-12 h-12 text-base rounded-2xl" : size === "sm" ? "w-8 h-8 text-[10px] rounded-lg" : "w-10 h-10 text-xs rounded-xl";
  const Generic = type === "CREDIT_CARD" ? CreditCard : type === "CASH" ? Banknote : (type === "SAVINGS" || type === "INVESTMENT") ? PiggyBank : type === "CHECKING" ? Landmark : Wallet;
  return (
    <div className={`${dim} flex items-center justify-center font-bold shrink-0 shadow-sm`} style={{ backgroundColor: bg, color: fg }} title={name}>
      {bank ? <span className="leading-none tracking-tight">{bank.abbr}</span> : <Generic size={size==="lg"?20:16} />}
    </div>
  );
}
