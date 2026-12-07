import { describe, expect, it } from "vitest";
import { eligibleMembers, isEligible } from "./eligibility";
import type { Member } from "./types";

const members: Member[] = [
  { id: "ananya", joinedAt: "2026-12-01T00:00:00Z", leftAt: null },
  { id: "diya", joinedAt: "2026-12-15T00:00:00Z", leftAt: null },
  {
    id: "kabir",
    joinedAt: "2026-12-01T00:00:00Z",
    leftAt: "2026-12-20T00:00:00Z"
  }
];

describe("eligibility", () => {
  it("excludes a late joiner and includes a member present for the expense", () => {
    const eligible = eligibleMembers(members, "2026-12-12T00:00:00Z");
    expect(eligible.map((member) => member.id)).toEqual(["ananya", "kabir"]);
  });

  it("includes the joinedAt boundary but excludes the leftAt boundary", () => {
    expect(isEligible(members[1], "2026-12-15T00:00:00Z")).toBe(true);
    expect(isEligible(members[2], "2026-12-20T00:00:00Z")).toBe(false);
  });
});
