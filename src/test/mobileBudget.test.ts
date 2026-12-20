import { describe, expect, it } from "vitest";

import { budgetWriteProblem, daysBetween, dueTone, monthPicture, monthlyAmount, nextDueAfterPayment, paidThisCycle, shiftDay, transferLegs } from "@/lib/mobileBudget";

describe("phone budget rules", () => {
  it("turns a fixed expense into its monthly amount with the web's factors", () => {
    expect(monthlyAmount(1000, "monthly")).toBe(1000);
    expect(monthlyAmount(1000, "weekly")).toBeCloseTo(4345);
    expect(monthlyAmount(1200, "yearly")).toBeCloseTo(100);
    expect(monthlyAmount(500, "one_time")).toBe(0);
  });

  it("compares income with the fixed plan plus the variable spend", () => {
    expect(monthPicture(13_000, 8_000, 2_000)).toEqual({ commitments: 10_000, result: 3_000, coverage: 1.3 });
    expect(monthPicture(4_000, 8_000, 2_000).result).toBe(-6_000);
    expect(monthPicture(500, 0, 0).coverage).toBe(0);
  });

  it("moves a due date by whole cycles and keeps short months valid", () => {
    expect(shiftDay("2026-01-31", "monthly", 1)).toBe("2026-02-28");
    expect(shiftDay("2026-12-20", "weekly", 1)).toBe("2026-12-27");
    expect(shiftDay("2026-12-20", "biweekly", -1)).toBe("2026-12-06");
    expect(shiftDay("2026-11-15", "quarterly", 1)).toBe("2027-02-15");
    expect(shiftDay("2026-12-20", "one_time", 1)).toBe("2026-12-20");
  });

  it("advances from the later of the due date and the payment day", () => {
    expect(nextDueAfterPayment("monthly", "2026-12-25", "2026-12-20")).toBe("2027-01-25");
    expect(nextDueAfterPayment("monthly", "2026-12-01", "2026-12-20")).toBe("2027-01-20");
    expect(nextDueAfterPayment("weekly", null, "2026-12-20")).toBe("2026-12-27");
    expect(nextDueAfterPayment("one_time", "2026-12-25", "2026-12-20")).toBeNull();
  });

  it("counts a fixed expense as paid only inside its current cycle", () => {
    expect(paidThisCycle("2026-12-20", "2027-01-15", "monthly")).toBe(true);
    expect(paidThisCycle("2026-11-10", "2026-12-25", "monthly")).toBe(false);
    expect(paidThisCycle(null, "2026-12-25", "monthly")).toBe(false);
    expect(paidThisCycle("2026-12-01", null, "monthly")).toBe(false);
  });

  it("grades a due date as late, within 3 days, within a week or later", () => {
    expect(daysBetween("2026-12-20", "2026-12-18")).toBe(-2);
    expect(dueTone(-2)).toBe("overdue");
    expect(dueTone(0)).toBe("soon");
    expect(dueTone(3)).toBe("soon");
    expect(dueTone(7)).toBe("upcoming");
    expect(dueTone(8)).toBe("ok");
    expect(dueTone(null)).toBe("none");
  });

  it("lets only admins record money, and only a positive amount", () => {
    expect(budgetWriteProblem(false, 100)).toBe("forbidden");
    expect(budgetWriteProblem(true, 0)).toBe("amount");
    expect(budgetWriteProblem(true, 100)).toBeNull();
  });

  it("registers cash to card as a till exit and card to cash as a till entry", () => {
    expect(transferLegs("cash", 1230)).toEqual({ tillType: "adjustment_out", tillAmount: 1230, cardAmount: 1230 });
    expect(transferLegs("card", 1230)).toEqual({ tillType: "adjustment_in", tillAmount: 1230, cardAmount: -1230 });
  });
});
