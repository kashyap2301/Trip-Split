import { describe, expect, it } from "vitest";
import { computeBalances } from "./balances";

describe("balances", () => {
  it("computes the Udaipur demo nets with the payer's own share netted out", () => {
    const expenses = [
      {
        paidBy: "kabir",
        amountPaise: 180000,
        shares: [
          { memberId: "ananya", sharePaise: 60000 },
          { memberId: "riya", sharePaise: 60000 },
          { memberId: "kabir", sharePaise: 60000 }
        ]
      },
      {
        paidBy: "riya",
        amountPaise: 240000,
        shares: [
          { memberId: "ananya", sharePaise: 80000 },
          { memberId: "riya", sharePaise: 80000 },
          { memberId: "kabir", sharePaise: 80000 }
        ]
      },
      {
        paidBy: "ananya",
        amountPaise: 90000,
        shares: [
          { memberId: "ananya", sharePaise: 30000 },
          { memberId: "riya", sharePaise: 30000 },
          { memberId: "kabir", sharePaise: 30000 }
        ]
      },
      {
        paidBy: "riya",
        amountPaise: 120000,
        shares: [
          { memberId: "ananya", sharePaise: 40000 },
          { memberId: "riya", sharePaise: 40000 },
          { memberId: "kabir", sharePaise: 40000 }
        ]
      },
      {
        paidBy: "ananya",
        amountPaise: 60000,
        shares: [
          { memberId: "ananya", sharePaise: 20000 },
          { memberId: "riya", sharePaise: 20000 },
          { memberId: "kabir", sharePaise: 20000 }
        ]
      }
    ];

    expect(computeBalances(expenses, ["ananya", "riya", "kabir", "diya"], [])).toEqual({
      ananya: -80000,
      riya: 130000,
      kabir: -50000,
      diya: 0
    });
  });

  it("handles partial splits and a payer included in the split", () => {
    expect(
      computeBalances(
        [
          {
            paidBy: "a",
            amountPaise: 10000,
            shares: [
              { memberId: "a", sharePaise: 4000 },
              { memberId: "b", sharePaise: 6000 }
            ]
          }
        ],
        ["a", "b", "c"],
        []
      )
    ).toEqual({ a: 6000, b: -6000, c: 0 });
  });

  it("applies settlements already paid", () => {
    expect(
      computeBalances(
        [
          {
            paidBy: "a",
            amountPaise: 10000,
            shares: [
              { memberId: "a", sharePaise: 2000 },
              { memberId: "b", sharePaise: 8000 }
            ]
          }
        ],
        ["a", "b"],
        [{ from: "b", to: "a", amountPaise: 3000 }]
      )
    ).toEqual({ a: 1000, b: -5000 });
  });
});
