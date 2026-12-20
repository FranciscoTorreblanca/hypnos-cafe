// The stretches of time the reports offer, in the phone's own calendar.

export type Period = "today" | "yesterday" | "last7" | "last30" | "thisMonth";

const midnight = (d: Date, shiftDays = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + shiftDays);

/** Start (included) and end (excluded) of a period; every period but yesterday runs through the end of today. */
export function periodRange(period: Period, now: Date): { start: string; end: string } {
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
