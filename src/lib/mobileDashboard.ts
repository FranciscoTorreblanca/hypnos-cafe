// Pure rules behind the phone app's Panel and its WiFi tab. No database access here.

const round2 = (n: number) => Math.round(n * 100) / 100;

/** How many days the Panel looks back: four full weeks ending today, so each weekday appears four times. */
export const DASHBOARD_DAYS = 28;

/** The calendar day a moment falls on where the business is, as YYYY-MM-DD. */
export function dayKey(moment: Date | string, timeZone: string): string {
  const date = typeof moment === "string" ? new Date(moment) : moment;
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  } catch {
    // An unknown time zone name must not take the Panel down.
    return new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  }
}

function shiftKey(key: string, days: number): string {
  const [y = 1970, m = 1, d = 1] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The last `count` calendar days where the business is, oldest first, ending today. */
export function lastDays(now: Date, timeZone: string, count = DASHBOARD_DAYS): string[] {
  const today = dayKey(now, timeZone);
  return Array.from({ length: count }, (_, i) => shiftKey(today, i - (count - 1)));
}

export interface PaymentRow {
  amount: number | null;
  tip: number | null;
  created_at: string;
}

export interface EventRow {
  name: string | null;
  starts_at: string;
  ends_at: string | null;
}

/** Sales, tips and charges of each day, with the events that ran on it. A day without charges still appears, at zero. */
export function dailySeries(payments: PaymentRow[], events: EventRow[], timeZone: string, now: Date, count = DASHBOARD_DAYS) {
  const days = lastDays(now, timeZone, count).map((date) => ({ date, sales: 0, tips: 0, charges: 0, events: [] as string[] }));
  const byDate = new Map(days.map((day) => [day.date, day]));
  for (const payment of payments) {
    const day = byDate.get(dayKey(payment.created_at, timeZone));
    if (!day) continue;
    day.sales += Number(payment.amount ?? 0);
    day.tips += Number(payment.tip ?? 0);
    day.charges += 1;
  }
  for (const event of events) {
    const name = (event.name ?? "").trim();
    if (!name) continue;
    const first = dayKey(event.starts_at, timeZone);
    const last = dayKey(event.ends_at ?? event.starts_at, timeZone);
    for (const day of days) {
      if (day.date >= first && day.date <= (last < first ? first : last) && !day.events.includes(name)) day.events.push(name);
    }
  }
  return days.map((day) => ({ ...day, sales: round2(day.sales), tips: round2(day.tips) }));
}

export interface OpenOrderRow {
  table_number: number;
  status: string;
  is_delivery: boolean | null;
}

/** The room right now. Delivery orders run on their own flow, so they neither occupy a table nor count as kitchen work here. */
export function roomStatus(orders: OpenOrderRow[], tableNumbers: number[]) {
  const dineIn = orders.filter((o) => !o.is_delivery && !["paid", "cancelled", "completed"].includes(o.status));
  const occupied = new Set(dineIn.map((o) => o.table_number));
  const count = (status: string) => dineIn.filter((o) => o.status === status).length;
  return {
    tablesOccupied: occupied.size,
    // A table with an open order exists even when nobody named it.
    tablesTotal: new Set([...tableNumbers, ...occupied]).size,
    pending: count("pending"),
    inProgress: count("in_progress"),
    ready: count("ready"),
    served: count("served"),
  };
}

/** A section is on unless the business switched it off; a business without a settings row has it on. */
export function featureOn(row: Record<string, unknown> | null | undefined, key: string): boolean {
  return row?.[key] !== false;
}
