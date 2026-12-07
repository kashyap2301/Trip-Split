import type { Payment } from "./types";

export function simplifyDebts(
  balances: Record<string, number>
): Payment[] {
  const remaining = { ...balances };
  const payments: Payment[] = [];

  while (true) {
    const creditors = Object.entries(remaining)
      .filter(([, amount]) => amount > 0)
      .sort(([idA, amountA], [idB, amountB]) => {
        if (amountB !== amountA) return amountB - amountA;
        return idA.localeCompare(idB);
      });
    const debtors = Object.entries(remaining)
      .filter(([, amount]) => amount < 0)
      .sort(([idA, amountA], [idB, amountB]) => {
        const debtA = Math.abs(amountA);
        const debtB = Math.abs(amountB);
        if (debtB !== debtA) return debtB - debtA;
        return idA.localeCompare(idB);
      });

    if (creditors.length === 0 || debtors.length === 0) {
      break;
    }

    const [creditorId, credit] = creditors[0];
    const [debtorId, debt] = debtors[0];
    const amountPaise = Math.min(credit, Math.abs(debt));

    payments.push({
      from: debtorId,
      to: creditorId,
      amountPaise
    });

    remaining[debtorId] += amountPaise;
    remaining[creditorId] -= amountPaise;
  }

  return payments;
}
