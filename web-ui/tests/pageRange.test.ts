import { describe, expect, it } from "vitest";
import { computePriceSummary, parsePageRange } from "../src/lib/pageRange";

describe("parsePageRange", () => {
  it("selects all pages when input is empty or All", () => {
    expect(parsePageRange("All", 6)).toEqual({ pages: [1, 2, 3, 4, 5, 6], error: null });
    expect(parsePageRange("", 3)).toEqual({ pages: [1, 2, 3], error: null });
  });

  it("deduplicates overlapping ranges so users are never double-charged", () => {
    expect(parsePageRange("1-3, 2-4, 6", 6)).toEqual({
      pages: [1, 2, 3, 4, 6],
      error: null,
    });
  });

  it("rejects out-of-bounds or malformed page tokens", () => {
    expect(parsePageRange("1-9", 6).error).toBeTruthy();
    expect(parsePageRange("abc", 6).error).toBeTruthy();
  });
});

describe("computePriceSummary", () => {
  it("computes the exact spec example: 5 B&W + 1 Color x 2 copies = ₱30.00", () => {
    const coins = computePriceSummary({
      bwPages: [1, 2, 3, 4, 5],
      colorPages: [6],
      copies: 2,
      bwRate: 2.0,
      colorRate: 5.0,
      paymentMethod: "coins",
    });
    expect(coins.totalPrice).toBe(30.0);
    expect(coins.expectedSheets).toBe(12);
    expect(coins.coverSheetCount).toBe(0);

    const cashless = computePriceSummary({
      bwPages: [1, 2, 3, 4, 5],
      colorPages: [6],
      copies: 2,
      bwRate: 2.0,
      colorRate: 5.0,
      paymentMethod: "cashless",
    });
    expect(cashless.totalPrice).toBe(30.0);
    expect(cashless.expectedSheets).toBe(13);
    expect(cashless.coverSheetCount).toBe(1);
  });
});
