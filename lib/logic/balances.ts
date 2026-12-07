import type { Expense, SettlementPaid } from "./types";

export function computeBalances(
  expenses: Expense[],
  memberIds: string[],
  settlementsPaid: SettlementPaid[]
): Record<string, number> {
  const balances = Object.fromEntries(memberIds.map((memberId) => [memberId, 0]));

  for (const expense of expenses) {
    if (!(expense.paidBy in balances)) {
      throw new Error(`Unknown payer: ${expense.paidBy}`);
    }
    balances[expense.paidBy] += expense.amountPaise;

    for (const share of expense.shares) {
      if (!(share.memberId in balances)) {
        throw new Error(`Unknown share member: ${share.memberId}`);
      }
      balances[share.memberId] -= share.sharePaise;
    }
  }

  for (const settlement of settlementsPaid) {
    if (!(settlement.from in balances) || !(settlement.to in balances)) {
      throw new Error("Settlement contains an unknown member");
    }
    balances[settlement.from] += settlement.amountPaise;
    balances[settlement.to] -= settlement.amountPaise;
  }

  return balances;
}
