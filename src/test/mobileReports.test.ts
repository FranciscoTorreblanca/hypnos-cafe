import { describe, expect, it } from "vitest";

import { nextOffset, paymentTotals, rangeProblem, salesSummary } from "@/lib/mobileReports";
import { cleanDenominations, clampDiscountAmount, denominationTotal } from "@/lib/mobileStation";
import { DEFAULT_HOURS, shiftsForDate } from "@/lib/scheduleRules";

describe("sales panel", () => {
  it("reports sales, the average per charge and the best sellers by revenue", () => {
    const summary = salesSummary(
      {
        gross_sales: 1000,
        net_revenue: 962.5,
        tips: 80,
        payment_count: 4,
        orders: 3,
        items_sold: 9,
        by_method: [
          { method: "cash", n: 1, gross: 250, net: 250 },
          { method: "card", n: 3, gross: 750, net: 712.5 },
        ],
        items: [
          { id: "a", name: "Café", name_en: "Coffee", qty: 5, revenue: 250 },
          { id: "b", name: "Pizza", name_en: null, qty: 2, revenue: 500 },
          { id: "c", name: "Agua", name_en: "", qty: 2, revenue: 60 },
        ],
      },
      2,
    );
    expect(summary.grossSales).toBe(1000);
    expect(summary.netRevenue).toBe(962.5);
    expect(summary.averageTicket).toBe(250);
    expect(summary.methods.map((m) => m.method)).toEqual(["card", "cash"]);
    expect(summary.topItems.map((i) => i.id)).toEqual(["b", "a"]);
    expect(summary.topItems[0]?.nameEn).toBe("Pizza");
  });

  it("a period without charges has no average", () => {
    expect(salesSummary({}).averageTicket).toBe(0);
    expect(salesSummary({}).methods).toEqual([]);
  });

  it("refuses a backwards or oversized range", () => {
    expect(rangeProblem("2026-12-20T06:00:00Z", "2026-12-21T06:00:00Z", 400)).toBeNull();
    expect(rangeProblem("2026-12-21T06:00:00Z", "2026-12-20T06:00:00Z", 400)).toBe("order");
    expect(rangeProblem("2024-01-01T00:00:00Z", "2026-12-20T00:00:00Z", 400)).toBe("too_long");
  });
});

describe("order history", () => {
  it("a short page is the last one; a full page continues after the rows received", () => {
    expect(nextOffset(0, 30)).toBe(30);
    expect(nextOffset(30, 12)).toBeNull();
    expect(nextOffset(0, 0)).toBeNull();
  });

  it("adds what was paid and tipped across split payments", () => {
    expect(paymentTotals([{ amount: 100, tip: 10 }, { amount: 53, tip: 0 }])).toEqual({ paid: 153, tip: 10 });
  });
});

describe("till closing by denominations", () => {
  it("keeps only known face values with whole positive counts", () => {
    expect(cleanDenominations({ "500": 2, "20": 0, "3": 4, "100": 1.5 })).toEqual({ "500": 2 });
    expect(cleanDenominations({})).toBeNull();
    expect(cleanDenominations(undefined)).toBeNull();
  });

  it("adds each face value times its count", () => {
    expect(denominationTotal({ "500": 2, "20": 3, "1": 4 })).toBe(1064);
  });
});

describe("fixed general discount", () => {
  it("comes off after the percentage and never exceeds what is left", () => {
    expect(clampDiscountAmount(20, 170, 10)).toBe(20);
    expect(clampDiscountAmount(500, 170, 10)).toBe(153);
    expect(clampDiscountAmount(-5, 170, 0)).toBe(0);
  });
});

describe("schedule", () => {
  const monday = new Date(2026, 11, 21);
  const data = {
    shifts: [
      { id: "s1", employee_id: "ana", weekday: 0, start_time: "08:00:00", end_time: "15:00:00", notes: "" },
      { id: "s2", employee_id: "luis", weekday: 0, start_time: "15:00:00", end_time: "22:00:00", notes: "" },
    ],
    exceptions: [{ id: "x1", employee_id: "luis", date: "2026-12-21", kind: "off" as const, start_time: null, end_time: null, notes: "" }],
    hours: DEFAULT_HOURS,
  };

  it("marks who opens, and a day off replaces the weekly shift", () => {
    const shifts = shiftsForDate(monday, data, ["ana", "luis"]);
    expect(shifts).toHaveLength(1);
    expect(shifts[0]).toMatchObject({ employee_id: "ana", start: "08:00", end: "15:00", opens: true, closes: false });
  });
});
