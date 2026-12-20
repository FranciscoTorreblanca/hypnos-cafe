import { expect, test } from "bun:test";

import { adjustmentPreview, applyBusinessBudget, asSource, barShare, costMoney, coverageShare, fromIsoDay, isoDay, paidOnDay, signedMoney } from "./budgetRules";

test("a bar fills by its share of the largest value, and any spend shows", () => {
  expect(barShare(500, 1000)).toBe(0.5);
  expect(barShare(1, 1000)).toBe(0.03);
  expect(barShare(0, 1000)).toBe(0);
  expect(barShare(10, 0)).toBe(0);
});

test("coverage never draws past full", () => {
  expect(coverageShare(0.85)).toBe(0.85);
  expect(coverageShare(1.3)).toBe(1);
  expect(coverageShare(0)).toBe(0);
});

test("an unknown way of paying reads as other", () => {
  expect(asSource("cash")).toBe("cash");
  expect(asSource("wire")).toBe("other");
});

test("a balance below zero reads with a minus before the peso sign", () => {
  expect(signedMoney(-300)).toBe("−$300");
  expect(signedMoney(4700)).toBe("$4,700");
  expect(signedMoney(0)).toBe("$0");
});

test("a cost reads as taken away, and plain when there is none", () => {
  expect(costMoney(1000)).toBe("−$1,000");
  expect(costMoney(0)).toBe("$0");
});

test("a late write or Undo cannot apply another business's balances", () => {
  let balance = { businessId: "B", total: 200 };
  expect(applyBusinessBudget({ businessId: "A", total: 100 }, "B", (next) => { balance = next; })).toBe(false);
  expect(balance).toEqual({ businessId: "B", total: 200 });
  expect(applyBusinessBudget({ businessId: "B", total: 150 }, "B", (next) => { balance = next; })).toBe(true);
  expect(balance.total).toBe(150);
  expect(applyBusinessBudget({ businessId: "B", total: 0 }, null, (next) => { balance = next; })).toBe(false);
  expect(balance.total).toBe(150);
});

test("an expense dated before today keeps its day; today or later is paid now", () => {
  const now = new Date(2026, 11, 20, 14);
  expect(paidOnDay(new Date(2026, 11, 15, 12), now)).toBe("2026-12-15");
  expect(paidOnDay(new Date(2026, 11, 20, 9), now)).toBeUndefined();
  expect(paidOnDay(new Date(2026, 11, 22, 9), now)).toBeUndefined();
});

test("a calendar day survives the trip through the date picker", () => {
  expect(isoDay(fromIsoDay("2027-01-31"))).toBe("2027-01-31");
  expect(isoDay(fromIsoDay(null, new Date(2026, 11, 20, 23, 30)))).toBe("2026-12-20");
});

test("an adjustment says what it will add or take away", () => {
  expect(adjustmentPreview(853, "900", 900)).toEqual({ delta: 47, kind: "up" });
  expect(adjustmentPreview(853, "800.50", 800.5)).toEqual({ delta: 52.5, kind: "down" });
  expect(adjustmentPreview(853, "853", 853)).toEqual({ delta: 0, kind: "same" });
  expect(adjustmentPreview(853, "", 0)).toBeNull();
});
