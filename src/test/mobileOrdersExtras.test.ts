import { describe, expect, it } from "vitest";

import { arrangeTables, canDiscountItem, clampItemDiscount, comboChoicesValid, comboLines, deliveryMoney, deliverySteps, lineTotal } from "@/lib/mobileOrders";

describe("phone combos", () => {
  it("shares the combo price over its products by what each costs alone", () => {
    // A $60 burger and a $40 drink sold together for $80.
    const lines = comboLines(80, [
      { menuItemId: "burger", quantity: 1, price: 60 },
      { menuItemId: "drink", quantity: 1, price: 40 },
    ]);
    expect(lines).toEqual([
      { menuItemId: "burger", quantity: 1, unitPrice: 48 },
      { menuItemId: "drink", quantity: 1, unitPrice: 32 },
    ]);
    expect(lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0)).toBe(80);
  });

  it("charges the combo price once when a product comes twice", () => {
    const lines = comboLines(90, [
      { menuItemId: "taco", quantity: 2, price: 30 },
      { menuItemId: "beer", quantity: 1, price: 60 },
    ]);
    expect(lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0)).toBeCloseTo(90, 2);
    expect(lines[0]?.unitPrice).toBe(22.5);
  });

  it("splits evenly when the products have no price of their own", () => {
    expect(comboLines(50, [{ menuItemId: "a", quantity: 1, price: 0 }, { menuItemId: "b", quantity: 1, price: 0 }]).map((l) => l.unitPrice)).toEqual([25, 25]);
  });

  it("takes exactly one option of each choice group", () => {
    const groups = [{ id: "drink", optionIds: ["cola", "water"] }, { id: "side", optionIds: ["fries"] }];
    expect(comboChoicesValid(groups, [{ groupId: "drink", menuItemId: "cola" }, { groupId: "side", menuItemId: "fries" }])).toBe(true);
    expect(comboChoicesValid(groups, [{ groupId: "drink", menuItemId: "cola" }])).toBe(false);
    expect(comboChoicesValid(groups, [{ groupId: "drink", menuItemId: "fries" }, { groupId: "side", menuItemId: "fries" }])).toBe(false);
    expect(comboChoicesValid(groups, [{ groupId: "drink", menuItemId: "cola" }, { groupId: "drink", menuItemId: "water" }])).toBe(false);
    expect(comboChoicesValid([], [])).toBe(true);
  });
});

describe("phone discount on one product", () => {
  it("is for admins, on open orders, never on combo products", () => {
    expect(canDiscountItem(true, "in_progress", null)).toBe(true);
    expect(canDiscountItem(false, "in_progress", null)).toBe(false);
    expect(canDiscountItem(true, "in_progress", "combo-1")).toBe(false);
    expect(canDiscountItem(true, "paid", null)).toBe(false);
  });

  it("takes the percentage first and never more than what is left", () => {
    expect(clampItemDiscount(2, 50, 10, 20)).toEqual({ percent: 10, amount: 20 });
    expect(lineTotal(2, 50, 10, 20)).toBe(70);
    expect(clampItemDiscount(2, 50, 50, 80)).toEqual({ percent: 50, amount: 50 });
    expect(clampItemDiscount(1, 50, 150, -5)).toEqual({ percent: 100, amount: 0 });
  });
});

describe("phone table order", () => {
  it("keeps only known tables, each once, and leaves the rest at the end", () => {
    expect(arrangeTables([3, 1, 3, 99], [1, 2, 3, 4])).toEqual([3, 1, 2, 4]);
    expect(arrangeTables([], [2, 1])).toEqual([2, 1]);
  });
});

describe("phone delivery orders", () => {
  it("is marked ready once and handed over only with products", () => {
    expect(deliverySteps("pending", "accepted", 0)).toEqual({ canAddItems: true, canMarkReady: false, canDeliver: false });
    expect(deliverySteps("pending", "accepted", 2)).toEqual({ canAddItems: true, canMarkReady: true, canDeliver: true });
    expect(deliverySteps("ready", "ready", 2)).toEqual({ canAddItems: false, canMarkReady: false, canDeliver: true });
    expect(deliverySteps("served", "delivered", 2).canDeliver).toBe(false);
    expect(deliverySteps("cancelled", "accepted", 2).canDeliver).toBe(false);
  });

  it("takes the platform's 25% off a $200 sale", () => {
    expect(deliveryMoney(200, 25)).toEqual({ commission: 50, net: 150 });
    expect(deliveryMoney(200, 0)).toEqual({ commission: 0, net: 200 });
  });
});
