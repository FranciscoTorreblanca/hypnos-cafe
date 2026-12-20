import { expect, test } from "bun:test";

import { countedTotal, isoDay, periodRange } from "./periods";

const now = new Date(2026, 11, 20, 15, 30);
const local = (iso: string) => new Date(iso);

test("today runs from this midnight to the next", () => {
  const { start, end } = periodRange("today", now);
  expect(local(start)).toEqual(new Date(2026, 11, 20));
  expect(local(end)).toEqual(new Date(2026, 11, 21));
});

test("yesterday ends where today starts", () => {
  const { start, end } = periodRange("yesterday", now);
  expect(local(start)).toEqual(new Date(2026, 11, 19));
  expect(local(end)).toEqual(new Date(2026, 11, 20));
});

test("7 days counts today as the seventh, and the month starts on the 1st", () => {
  expect(local(periodRange("last7", now).start)).toEqual(new Date(2026, 11, 14));
  expect(local(periodRange("last30", now).start)).toEqual(new Date(2026, 10, 21));
  expect(local(periodRange("thisMonth", now).start)).toEqual(new Date(2026, 11, 1));
  expect(local(periodRange("thisMonth", now).end)).toEqual(new Date(2026, 11, 21));
});

test("the calendar date is the phone's own", () => {
  expect(isoDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
});

test("counted cash adds each face value times its count", () => {
  expect(countedTotal({ "500": 2, "20": 3, "1": 4 })).toBe(1064);
  expect(countedTotal({})).toBe(0);
});
