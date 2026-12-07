import type { Member, Timestamp } from "./types";

function timestampValue(value: Timestamp): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

export function isEligible(member: Member, expenseAt: Timestamp): boolean {
  const expenseTime = timestampValue(expenseAt);
  const joinedTime = timestampValue(member.joinedAt);
  const leftTime = member.leftAt === null ? null : timestampValue(member.leftAt);

  return joinedTime <= expenseTime && (leftTime === null || expenseTime < leftTime);
}

export function eligibleMembers(
  members: Member[],
  expenseAt: Timestamp
): Member[] {
  return members.filter((member) => isEligible(member, expenseAt));
}
