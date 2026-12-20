import { expect, test } from "bun:test";

import { changePct, heatStep, intensity, periodDays, shortMoney, total, weeks, type Day } from "./dashboard";

const days: Day[] = Array.from({ length: 28 }, (_, i) => ({ date: `d${i + 1}`, sales: (i + 1) * 100, tips: i + 1, charges: 1, events: [] }));

test("today compares with yesterday, yesterday with the day before", () => {
  const today = periodDays(days, "today");
  expect(today.current.map((d) => d.date)).toEqual(["d28"]);
  expect(today.previous?.map((d) => d.date)).toEqual(["d27"]);
  const yesterday = periodDays(days, "yesterday");
  expect(yesterday.current.map((d) => d.date)).toEqual(["d27"]);
  expect(yesterday.previous?.map((d) => d.date)).toEqual(["d26"]);
});

test("the last 7 days compare with the 7 before them", () => {
  const { current, previous } = periodDays(days, "last7");
  expect(current.map((d) => d.date)).toEqual(["d22", "d23", "d24", "d25", "d26", "d27", "d28"]);
  expect(total(current, "sales")).toBe(17500);
  expect(total(previous ?? [], "sales")).toBe(12600);
  expect(changePct(17500, 12600)).toBe(39);
});

test("a month compares with nothing, and nothing compares with a day without sales", () => {
  expect(periodDays(days, "thisMonth").previous).toBeNull();
  expect(changePct(500, 0)).toBeNull();
  expect(changePct(500, null)).toBeNull();
  expect(changePct(450, 500)).toBe(-10);
});

test("four weeks make four rows of seven with today last", () => {
  const rows = weeks(days);
  expect(rows).toHaveLength(4);
  expect(rows.every((row) => row.length === 7)).toBe(true);
  expect(rows[3]?.[6]?.date).toBe("d28");
});

test("a day's strength is its share of the best day", () => {
  expect(intensity(0, 2800)).toBe(0);
  expect(intensity(1400, 2800)).toBe(0.5);
  expect(intensity(2800, 2800)).toBe(1);
  expect(intensity(50, 0)).toBe(0);
});

test("chart amounts stay short", () => {
  expect(shortMoney(0)).toBe("$0");
  expect(shortMoney(849.6)).toBe("$850");
  expect(shortMoney(1240)).toBe("$1.2k");
  expect(shortMoney(12950)).toBe("$13k");
});

test("a day falls in one of five strengths, and any sale is at least the faintest", () => {
  expect(heatStep(0, 1200)).toBe(0);
  expect(heatStep(1, 1200)).toBe(1);
  expect(heatStep(300, 1200)).toBe(2);
  expect(heatStep(700, 1200)).toBe(3);
  expect(heatStep(1200, 1200)).toBe(5);
});
