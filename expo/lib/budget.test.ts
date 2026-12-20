import { expect, test } from "bun:test";

import { applyBusinessBudget, asSource, barShare, costMoney, coverageShare, signedMoney } from "./budgetRules";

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
