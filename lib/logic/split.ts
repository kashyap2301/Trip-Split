import type { ExpenseShare } from "./types";

export type ExactShares = Record<string, number> | ExpenseShare[];

function sharesAsEntries(shares: ExactShares): ExpenseShare[] {
  return Array.isArray(shares)
    ? shares
    : Object.entries(shares).map(([memberId, sharePaise]) => ({
        memberId,
        sharePaise
      }));
}

export function equalSplit(
  totalPaise: number,
  memberIds: string[]
): Record<string, number> {
  if (totalPaise <= 0 || !Number.isInteger(totalPaise)) {
    throw new Error("totalPaise must be a positive integer");
  }
  if (memberIds.length === 0) {
    throw new Error("memberIds must not be empty");
  }

  const sortedIds = [...new Set(memberIds)].sort();
  if (sortedIds.length === 0) {
    throw new Error("memberIds must not be empty");
  }

  const base = Math.floor(totalPaise / sortedIds.length);
  const remainder = totalPaise % sortedIds.length;

  return Object.fromEntries(
    sortedIds.map((memberId, index) => [
      memberId,
      base + (index < remainder ? 1 : 0)
    ])
  );
}

export function validateExactSplit(
  totalPaise: number,
  shares: ExactShares
): { ok: boolean; remainingPaise: number } {
  const entries = sharesAsEntries(shares);
  const sum = entries.reduce((total, share) => total + share.sharePaise, 0);
  const hasNegativeShare = entries.some((share) => share.sharePaise < 0);
  const remainingPaise = totalPaise - sum;

  return {
    ok: !hasNegativeShare && sum === totalPaise,
    remainingPaise
  };
}
