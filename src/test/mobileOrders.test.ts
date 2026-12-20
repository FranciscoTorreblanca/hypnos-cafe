import { describe, expect, it } from "vitest";

import { buildTables, canRemoveItem, composeNotes, finalAmount, orderFlags, paymentProblem, planSplit } from "@/lib/mobileOrders";

const waiter = { userId: "w1", isAdmin: false };
const admin = { userId: "a1", isAdmin: true };
const order = (status: string, createdBy = "w1") => ({ status, createdBy, itemCount: 2, totalQuantity: 3 });

describe("phone order rules", () => {
  it("lets staff cancel only their own orders before they are ready, and admins any", () => {
    expect(orderFlags(order("in_progress"), waiter).canCancel).toBe(true);
    expect(orderFlags(order("ready"), waiter).canCancel).toBe(false);
    expect(orderFlags(order("pending", "other"), waiter).canCancel).toBe(false);
    expect(orderFlags(order("served", "other"), admin).canCancel).toBe(true);
  });

  it("allows payment once the order is sent, without waiting for ready or served", () => {
    expect(orderFlags(order("pending"), waiter).canPay).toBe(false);
    expect(orderFlags(order("in_progress"), waiter).canPay).toBe(true);
    expect(orderFlags(order("served"), waiter).canPay).toBe(true);
  });

  it("lets staff remove only pending items from their own order", () => {
    expect(canRemoveItem(order("in_progress"), "pending", waiter)).toBe(true);
    expect(canRemoveItem(order("in_progress"), "ready", waiter)).toBe(false);
    expect(canRemoveItem(order("in_progress", "other"), "pending", waiter)).toBe(false);
    expect(canRemoveItem(order("served", "other"), "ready", admin)).toBe(true);
  });

  it("applies the general discount as percentage first, then the fixed amount", () => {
    expect(finalAmount(200, 10, 20)).toBe(160);
    expect(finalAmount(50, 0, 80)).toBe(0);
  });

  it("requires the charged amounts to add up to the total, tips aside", () => {
    expect(paymentProblem([{ amount: 160, tip: 24 }], 160)).toBeNull();
    expect(paymentProblem([{ amount: 100, tip: 0 }, { amount: 60, tip: 10 }], 160)).toBeNull();
    expect(paymentProblem([{ amount: 100, tip: 0 }], 160)).toBe("mismatch");
    expect(paymentProblem([{ amount: 0, tip: 0 }], 160)).toBe("empty");
  });

  it("splits whole and partial lines, keeping at least one unit on the parent", () => {
    const items = [{ id: "a", quantity: 2 }, { id: "b", quantity: 1 }];
    expect(planSplit(items, [{ itemId: "a", qty: 1 }, { itemId: "b", qty: 1 }])).toEqual({
      fullMoveIds: ["b"],
      partialMoves: [{ sourceId: "a", moveQty: 1, remainingQty: 1 }],
    });
    expect(planSplit(items, [{ itemId: "a", qty: 2 }, { itemId: "b", qty: 1 }])).toBeNull();
    expect(planSplit(items, [{ itemId: "a", qty: 3 }])).toBeNull();
  });

  it("lists named tables and tables with open orders in the saved order", () => {
    const orders = [
      { id: "o2", tableNumber: 5, parentOrderId: "o1", createdAt: "2026-01-01T10:05:00Z" },
      { id: "o1", tableNumber: 5, parentOrderId: null, createdAt: "2026-01-01T10:00:00Z" },
    ];
    const tables = buildTables(orders, { "2": "Barra", "9": "Terraza" }, [9, 2]);
    expect(tables.map((t) => t.number)).toEqual([9, 2, 5]);
    expect(tables[0]?.label).toBe("Terraza");
    expect(tables[2]?.order?.id).toBe("o1");
    expect(tables[2]?.subOrders.map((o) => o.id)).toEqual(["o2"]);
  });

  it("puts chosen extras before the waiter's note", () => {
    expect(composeNotes(["Leche de avena"], "sin azúcar")).toBe("+ Leche de avena — sin azúcar");
    expect(composeNotes([], "")).toBe("");
  });
});
