// Report calendar ranges; Panel supplies the business's time zone.

export type Period = "today" | "yesterday" | "last7" | "last30" | "thisMonth";

const midnight = (d: Date, shiftDays = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + shiftDays);

/** Start (included) and end (excluded) of a period; every period but yesterday runs through the end of today. */
export function periodRange(period: Period, now: Date, timeZone?: string): { start: string; end: string } {
  if (timeZone) return comparisonRanges(period, now, timeZone).current;
  const tomorrow = midnight(now, 1);
  let start: Date;
  let end = tomorrow;
  if (period === "today") start = midnight(now);
  else if (period === "yesterday") {
    start = midnight(now, -1);
    end = midnight(now);
  } else if (period === "last7") start = midnight(now, -6);
  else if (period === "last30") start = midnight(now, -29);
  else start = new Date(now.getFullYear(), now.getMonth(), 1);
  return { start: start.toISOString(), end: end.toISOString() };
}

type Range = { start: string; end: string };

/** Resolve calendar midnight independently for each boundary, including daylight-saving changes. */
function zonedMidnight(calendar: Date, timeZone: string): string {
  const target = calendar.getTime();
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  let instant = target;
  for (let i = 0; i < 4; i++) {
    const parts = format.formatToParts(new Date(instant));
    const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const represented = Date.UTC(value("year"), value("month") - 1, value("day"), value("hour"), value("minute"), value("second"));
    const adjustment = target - represented;
    if (adjustment === 0) break;
    instant += adjustment;
  }
  return new Date(instant).toISOString();
}

/** Current window and the same number of calendar days immediately before it. */
export function comparisonRanges(period: Period, now: Date, timeZone: string): { current: Range; previous: Range } {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const today = Date.UTC(value("year"), value("month") - 1, value("day"));
  const day = 86_400_000;
  const end = today + (period === "yesterday" ? 0 : day);
  const start = period === "thisMonth" ? Date.UTC(value("year"), value("month") - 1, 1)
    : period === "last7" ? today - 6 * day
    : period === "last30" ? today - 29 * day
    : period === "yesterday" ? today - day : today;
  const boundary = (ms: number) => zonedMidnight(new Date(ms), timeZone);
  return {
    current: { start: boundary(start), end: boundary(end) },
    previous: { start: boundary(start - (end - start)), end: boundary(start) },
  };
}

/** The calendar date the phone is living, as YYYY-MM-DD. */
export function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Counted cash from how many of each bill or coin there are. */
export function countedTotal(counts: Record<string, number>): number {
  let total = 0;
  for (const [face, count] of Object.entries(counts)) total += Number(face) * count;
  return Math.round(total * 100) / 100;
}

export const DENOMINATIONS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1] as const;
