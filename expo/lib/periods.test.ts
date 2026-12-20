import { expect, test } from "bun:test";

import { comparisonRanges, countedTotal, isoDay, periodRange } from "./periods";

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

test("Panel uses the business day even when the phone has already reached tomorrow", () => {
  const ranges = comparisonRanges("today", new Date("2026-12-21T02:00:00Z"), "America/Mexico_City");
  expect(ranges.current).toEqual({ start: "2026-12-20T06:00:00.000Z", end: "2026-12-21T06:00:00.000Z" });
  expect(ranges.previous).toEqual({ start: "2026-12-19T06:00:00.000Z", end: ranges.current.start });
  expect(periodRange("today", new Date("2026-12-21T02:00:00Z"), "America/Mexico_City")).toEqual(ranges.current);
});

test("this month compares with an equally long stretch before its first day", () => {
  const ranges = comparisonRanges("thisMonth", new Date("2026-12-20T18:00:00Z"), "America/Mexico_City");
  expect(ranges.current).toEqual({ start: "2026-12-01T06:00:00.000Z", end: "2026-12-21T06:00:00.000Z" });
  expect(ranges.previous).toEqual({ start: "2026-11-11T06:00:00.000Z", end: ranges.current.start });
});

test("equal calendar windows keep their own offsets across daylight saving", () => {
  const ranges = comparisonRanges("last7", new Date("2026-03-09T12:00:00Z"), "America/New_York");
  expect(ranges.current).toEqual({ start: "2026-03-03T05:00:00.000Z", end: "2026-03-10T04:00:00.000Z" });
  expect(ranges.previous).toEqual({ start: "2026-02-24T05:00:00.000Z", end: ranges.current.start });
});
