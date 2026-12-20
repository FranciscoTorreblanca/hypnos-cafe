import { describe, expect, it } from "vitest";

import { adjustmentDelta, debtPayment, debtSettled, debtStatus, debtTotals, expensePaidAt } from "@/lib/mobileBudget";

describe("phone budget: expenses with an earlier date", () => {
  const now = new Date("2026-12-20T20:00:00.000Z");

  it("records today's expense at the moment it is saved", () => {
    expect(expensePaidAt(undefined, "2026-12-20", now)).toBe(now.toISOString());
    expect(expensePaidAt("2026-12-20", "2026-12-20", now)).toBe(now.toISOString());
  });

  it("files an earlier expense on its own day", () => {
    expect(expensePaidAt("2026-12-15", "2026-12-20", now)).toBe("2026-12-15T12:00:00.000Z");
  });

  it("refuses a day after today", () => {
    expect(expensePaidAt("2026-12-21", "2026-12-20", now)).toBeNull();
  });
});

describe("phone budget: balance adjustment", () => {
  it("moves the balance by the difference to the counted amount", () => {
    expect(adjustmentDelta(853, 900)).toBe(47);
    expect(adjustmentDelta(853, 800.5)).toBe(-52.5);
    expect(adjustmentDelta(853, 853)).toBe(0);
  });
});

describe("phone budget: supplier debts", () => {
  const today = "2026-12-20";

  it("marks a debt late, due soon or pending by its due date", () => {
    expect(debtStatus({ amount: 1000, paid: 400, settled: false, dueOn: "2026-12-18" }, today)).toEqual({ outstanding: 600, daysUntilDue: -2, tone: "overdue" });
    expect(debtStatus({ amount: 1000, paid: 0, settled: false, dueOn: "2026-12-27" }, today).tone).toBe("soon");
    expect(debtStatus({ amount: 1000, paid: 0, settled: false, dueOn: "2026-12-28" }, today).tone).toBe("pending");
    expect(debtStatus({ amount: 1000, paid: 0, settled: false, dueOn: null }, today)).toEqual({ outstanding: 1000, daysUntilDue: null, tone: "pending" });
  });

  it("owes nothing on a settled debt", () => {
    expect(debtStatus({ amount: 1000, paid: 1000, settled: true, dueOn: "2026-12-01" }, today)).toEqual({ outstanding: 0, daysUntilDue: null, tone: "settled" });
  });

  it("adds up what is owed and what is already late", () => {
    expect(
      debtTotals([
        { outstanding: 600, tone: "overdue" },
        { outstanding: 1000, tone: "soon" },
        { outstanding: 250.5, tone: "pending" },
      ]),
    ).toEqual({ total: 1850.5, overdue: 600 });
  });

  it("a partial payment leaves the rest owed, and paying it all settles the debt", () => {
    expect(debtPayment(1000, 400, 250)).toEqual({ applied: 250, paid: 650, settled: false });
    expect(debtPayment(1000, 650, 350)).toEqual({ applied: 350, paid: 1000, settled: true });
  });

  it("a payment never covers more than what is owed", () => {
    expect(debtPayment(1000, 400, 5000)).toEqual({ applied: 600, paid: 1000, settled: true });
  });

  it("editing the amount settles the debt only when what was paid covers it", () => {
    expect(debtSettled(500, 500)).toBe(true);
    expect(debtSettled(800, 500)).toBe(false);
  });
});
