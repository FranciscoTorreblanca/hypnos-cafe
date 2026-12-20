import { describe, expect, it } from "vitest";

import { dailySeries, dayKey, featureOn, lastDays, roomStatus } from "@/lib/mobileDashboard";

const TZ = "America/Mexico_City";
// 20 Dec 2026, 01:26 in Mexico City (UTC-6).
const now = new Date("2026-12-20T07:26:00Z");

describe("panel days", () => {
  it("puts a late-night charge on the business's own day, not the UTC one", () => {
    expect(dayKey("2026-12-20T03:00:00Z", TZ)).toBe("2026-12-19");
    expect(dayKey("2026-12-20T06:30:00Z", TZ)).toBe("2026-12-20");
  });

  it("covers four weeks ending today, oldest first", () => {
    const days = lastDays(now, TZ);
    expect(days).toHaveLength(28);
    expect(days[0]).toBe("2026-11-23");
    expect(days[27]).toBe("2026-12-20");
  });

  it("adds sales, tips and charges per day and keeps empty days at zero", () => {
    const days = dailySeries(
      [
        { amount: 100, tip: 10, created_at: "2026-12-20T03:00:00Z" },
        { amount: 50.5, tip: null, created_at: "2026-12-19T20:00:00Z" },
        { amount: 70, tip: 5, created_at: "2026-12-20T06:30:00Z" },
        { amount: 999, tip: 0, created_at: "2026-10-01T12:00:00Z" },
      ],
      [],
      TZ,
      now,
    );
    expect(days.at(-1)).toEqual({ date: "2026-12-20", sales: 70, tips: 5, charges: 1, events: [] });
    expect(days.at(-2)).toEqual({ date: "2026-12-19", sales: 150.5, tips: 10, charges: 2, events: [] });
    expect(days.at(-3)?.sales).toBe(0);
    expect(days.reduce((s, d) => s + d.sales, 0)).toBe(220.5);
  });

  it("marks every day an event runs on", () => {
    const days = dailySeries([], [{ name: "Noche de jazz", starts_at: "2026-12-18T02:00:00Z", ends_at: "2026-12-19T05:00:00Z" }], TZ, now);
    const marked = days.filter((d) => d.events.length > 0).map((d) => d.date);
    expect(marked).toEqual(["2026-12-17", "2026-12-18"]);
  });
});

describe("room right now", () => {
  it("leaves delivery out of occupied tables and kitchen counts", () => {
    const room = roomStatus(
      [
        { table_number: 1, status: "pending", is_delivery: false },
        { table_number: 1, status: "served", is_delivery: false },
        { table_number: 2, status: "in_progress", is_delivery: null },
        { table_number: 90, status: "ready", is_delivery: true },
        { table_number: 3, status: "paid", is_delivery: false },
      ],
      [1, 2, 3, 4],
    );
    expect(room).toEqual({ tablesOccupied: 2, tablesTotal: 4, pending: 1, inProgress: 1, ready: 0, served: 1 });
  });
});

describe("business sections", () => {
  it("keeps a section on unless the business switched it off", () => {
    expect(featureOn(null, "wifi")).toBe(true);
    expect(featureOn({ wifi: true }, "wifi")).toBe(true);
    expect(featureOn({ wifi: false }, "wifi")).toBe(false);
  });
});
