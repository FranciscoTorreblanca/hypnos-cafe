import { expect, test } from "bun:test";

import { comboPicks, discountPreview, moved, priceFor, sellable } from "./orderRules";

const beer = { price: 90, promoPrice: 70, isAvailable: true, platformPrices: [{ platformId: "rappi", price: 120, isAvailable: true }] };

test("a delivery order sells at the platform's price, a table at the promotion", () => {
  expect(priceFor(beer)).toBe(70);
  expect(priceFor(beer, "rappi")).toBe(120);
  expect(priceFor(beer, "other")).toBe(70);
});

test("a product the platform switched off is not sold on its orders", () => {
  const off = { ...beer, platformPrices: [{ platformId: "rappi", price: 120, isAvailable: false }] };
  expect(sellable(off)).toBe(true);
  expect(sellable(off, "rappi")).toBe(false);
  expect(sellable({ ...beer, isAvailable: false }, "rappi")).toBe(false);
});

test("a combo picks the first available option until the person chooses another", () => {
  const groups = [{ id: "drink", options: [{ menuItemId: "cola", isAvailable: false }, { menuItemId: "water", isAvailable: true }, { menuItemId: "tea", isAvailable: true }] }];
  expect(comboPicks(groups, undefined)).toEqual([{ groupId: "drink", menuItemId: "water" }]);
  expect(comboPicks(groups, { drink: "tea" })).toEqual([{ groupId: "drink", menuItemId: "tea" }]);
  expect(comboPicks(groups, { drink: "cola" })).toEqual([{ groupId: "drink", menuItemId: "water" }]);
  expect(comboPicks([{ id: "side", options: [{ menuItemId: "fries", isAvailable: false }] }], undefined)).toBeNull();
});

test("a table moves one place and stays put at the ends", () => {
  expect(moved([1, 2, 3], 2, -1)).toEqual([1, 3, 2]);
  expect(moved([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  expect(moved([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
});

test("a product discount takes the percentage first and never more than what is left", () => {
  expect(discountPreview(100, 10, 20)).toEqual({ percent: 10, amount: 20, total: 70 });
  expect(discountPreview(100, 50, 80)).toEqual({ percent: 50, amount: 50, total: 0 });
});
