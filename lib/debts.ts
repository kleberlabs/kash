export type DebtItem = {
  id: string;
  name: string;
  creditor?: string | null;
  kind: string;
  totalAmount: number;
  remainingAmount: number;
  monthlyPayment: number;
  interestRate?: number | null;
  totalInstallments?: number | null;
  paidInstallments: number;
  dueDay: number;
  nextDueDate?: Date | null;
  status: string;
};

export type DebtSummary = {
  activeCount: number;
  paidCount: number;
  totalOriginal: number;
  totalRemaining: number;
  paidPct: number;
  monthlyCommitment: number;
  incomeCommitmentPct: number | null;
  overdueCount: number;
  debtFreeDate: Date | null;
};

export function summarizeDebts(
  debts: DebtItem[],
  avgMonthlyIncome: number,
  ref = new Date()
): DebtSummary {
  const startOfToday = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const active = debts.filter(d => d.status !== "PAID" && d.remainingAmount > 0.01);
  const paidCount = debts.length - active.length;

  const totalOriginal = active.reduce((s, d) => s + Math.max(0, d.totalAmount), 0);
  const totalRemaining = active.reduce((s, d) => s + Math.max(0, d.remainingAmount), 0);
  const paidPct = totalOriginal > 0
    ? Math.min(100, Math.max(0, ((totalOriginal - totalRemaining) / totalOriginal) * 100))
    : 0;

  const monthlyCommitment = active.reduce((s, d) => s + Math.max(0, d.monthlyPayment), 0);
  const incomeCommitmentPct = avgMonthlyIncome > 0
    ? (monthlyCommitment / avgMonthlyIncome) * 100
    : null;

  let overdueCount = 0;
  let debtFreeDate: Date | null = null;

  for (const d of active) {
    if (d.nextDueDate) {
      const due = new Date(d.nextDueDate);
      const dueStart = new Date(due.getFullYear(), due.getMonth(), due.getDate());
      if (dueStart < startOfToday) overdueCount++;
    }

    let monthsLeft: number | null = null;
    if (d.totalInstallments && d.totalInstallments > d.paidInstallments) {
      monthsLeft = d.totalInstallments - d.paidInstallments;
    } else if (d.monthlyPayment > 0) {
      monthsLeft = Math.ceil(d.remainingAmount / d.monthlyPayment);
    }

    if (monthsLeft != null && monthsLeft > 0) {
      const proj = new Date(ref.getFullYear(), ref.getMonth() + monthsLeft, Math.min(28, Math.max(1, d.dueDay || 10)), 12);
      if (!debtFreeDate || proj > debtFreeDate) {
        debtFreeDate = proj;
      }
    }
  }

  return {
    activeCount: active.length,
    paidCount,
    totalOriginal,
    totalRemaining,
    paidPct,
    monthlyCommitment,
    incomeCommitmentPct,
    overdueCount,
    debtFreeDate,
  };
}
