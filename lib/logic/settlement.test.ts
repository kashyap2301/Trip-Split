import { describe, expect, it } from "vitest";
import { simplifyDebts } from "./settlement";

describe("settlement", () => {
  it("simplifies the Udaipur demo into two payments", () => {
    const balances = {
      ananya: -80000,
      riya: 130000,
      kabir: -50000,
      diya: 0
    };

    expect(Object.values(balances).reduce((sum, value) => sum + value, 0)).toBe(0);
    expect(simplifyDebts(balances)).toEqual([
      { from: "ananya", to: "riya", amountPaise: 80000 },
      { from: "kabir", to: "riya", amountPaise: 50000 }
    ]);
  });

  it("cancels circular debts with zero payments", () => {
    expect(
      simplifyDebts({
        a: 0,
        b: 0,
        c: 0
      })
    ).toEqual([]);
  });

  it("uses deterministic tie-breaking and repeatedly matches the largest remaining debtor", () => {
    const payments = simplifyDebts({
      a: -7000,
      b: -3000,
      c: 5000,
      d: 5000
    });
    expect(payments).toEqual([
      { from: "a", to: "c", amountPaise: 5000 },
      { from: "b", to: "d", amountPaise: 3000 },
      { from: "a", to: "d", amountPaise: 2000 }
    ]);
    expect(payments.length).toBeLessThanOrEqual(3);
  });
});
