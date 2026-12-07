import { describe, expect, it } from "vitest";
import { equalSplit, validateExactSplit } from "./split";

describe("split", () => {
  it("handles the Udaipur demo and partial splits", () => {
    expect(equalSplit(180000, ["ananya", "riya", "kabir"])).toEqual({
      ananya: 60000,
      kabir: 60000,
      riya: 60000
    });
    expect(equalSplit(90000, ["ananya", "riya"])).toEqual({
      ananya: 45000,
      riya: 45000
    });
  });

  it("uses largest remainder with deterministic ordering", () => {
    expect(equalSplit(10000, ["c", "a", "b"])).toEqual({
      a: 3334,
      b: 3333,
      c: 3333
    });
    expect(equalSplit(1, ["a", "b", "c"])).toEqual({
      a: 1,
      b: 0,
      c: 0
    });
    expect(equalSplit(9007199254740990, ["a", "b", "c"]).a).toBe(
      3002399751580330
    );
  });

  it("rejects an empty list or non-positive total", () => {
    expect(() => equalSplit(0, ["a"])).toThrow();
    expect(() => equalSplit(100, [])).toThrow();
  });

  it("validates exact shares and reports the remainder", () => {
    expect(validateExactSplit(10000, { a: 6000, b: 3000 })).toEqual({
      ok: false,
      remainingPaise: 1000
    });
    expect(validateExactSplit(10000, { a: -1, b: 10001 })).toEqual({
      ok: false,
      remainingPaise: 0
    });
    expect(validateExactSplit(10000, { a: 6000, b: 4000 })).toEqual({
      ok: true,
      remainingPaise: 0
    });
  });
});
