import { describe, expect, it } from "vitest";

import { overcharges, paidTowardCheck } from "@/lib/mobileOrders";

// Mesa 1, 23 Dec: $175 by card at 20:31, then the table was served again from 22:28 on for $1,220.
const earlier = { amount: 175, createdAt: "2026-12-23T20:31:29.589181+00:00" };
const items = [
  "2026-12-23T22:28:17.005206+00:00",
  "2026-12-23T23:23:43.955044+00:00",
  "2026-12-24T01:17:59.556957+00:00",
];

describe("charging a reopened order", () => {
  it("charges the whole check when the earlier payment came before every product on it", () => {
    expect(paidTowardCheck([earlier], items)).toBe(0);
    expect(overcharges([earlier], items, 1220, 1220)).toBe(false);
  });

  it("still refuses to charge the same check twice", () => {
    const first = { amount: 1220, createdAt: "2026-12-26T03:55:00+00:00" };
    expect(overcharges([first], items, 1220, 1220)).toBe(true);
    expect(overcharges([earlier, first], items, 1220, 1220)).toBe(true);
  });

  it("counts a payment made after the first product, even when more was ordered later", () => {
    const midway = { amount: 500, createdAt: "2026-12-23T23:00:00+00:00" };
    expect(paidTowardCheck([earlier, midway], items)).toBe(500);
    expect(overcharges([midway], items, 1220, 1220)).toBe(true);
    expect(overcharges([midway], items, 720, 1220)).toBe(false);
  });

  it("counts a payment whose time cannot be read, and every payment when the order has no products", () => {
    expect(
      overcharges([{ amount: 1220, createdAt: "" }], items, 1220, 1220),
    ).toBe(true);
    expect(paidTowardCheck([earlier], [])).toBe(175);
  });

  it("allows a first charge and tolerates 50 cents of rounding", () => {
    expect(overcharges([], items, 1220, 1220)).toBe(false);
    expect(overcharges([], items, 1220.5, 1220)).toBe(false);
    expect(overcharges([], items, 1221, 1220)).toBe(true);
  });
});
