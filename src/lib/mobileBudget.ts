// Budget rules the phone app and its server share. Pure, so they can be tested without a database.

export const FREQUENCIES = [
  "daily",
  "weekly",
  "biweekly",
  "monthly",
  "quarterly",
  "yearly",
  "one_time",
] as const;
export type Frequency = (typeof FREQUENCIES)[number];

/** How many times a fixed expense falls in an average month; the same factors the web Budget uses. */
export const MONTHLY_FACTOR: Record<Frequency, number> = {
  daily: 30,
  weekly: 4.345,
  biweekly: 2.1725,
  monthly: 1,
  quarterly: 1 / 3,
  yearly: 1 / 12,
  one_time: 0,
};

export function asFrequency(value: string): Frequency {
  return (FREQUENCIES as readonly string[]).includes(value)
    ? (value as Frequency)
    : "one_time";
}

export function monthlyAmount(amount: number, frequency: string): number {
  return amount * MONTHLY_FACTOR[asFrequency(frequency)];
}

function dayParts(day: string): [number, number, number] {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  return [y ?? 1970, m ?? 1, d ?? 1];
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A calendar day moved by whole cycles of a frequency; the 31st of a short month lands on its last day. */
export function shiftDay(
  day: string,
  frequency: string,
  cycles: number,
): string {
  const [y, m, d] = dayParts(day);
  const byDays = (n: number) => isoDay(new Date(Date.UTC(y, m - 1, d + n)));
  const byMonths = (n: number) => {
    const first = new Date(Date.UTC(y, m - 1 + n, 1));
    const lastDay = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
    return isoDay(
      new Date(
        Date.UTC(
          first.getUTCFullYear(),
          first.getUTCMonth(),
          Math.min(d, lastDay),
        ),
      ),
    );
  };
  switch (asFrequency(frequency)) {
    case "daily":
      return byDays(cycles);
    case "weekly":
      return byDays(7 * cycles);
    case "biweekly":
      return byDays(14 * cycles);
    case "monthly":
      return byMonths(cycles);
    case "quarterly":
      return byMonths(3 * cycles);
    case "yearly":
      return byMonths(12 * cycles);
    default:
      return day.slice(0, 10);
  }
}

/** Whole days from one calendar day to another; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = dayParts(from);
  const [ty, tm, td] = dayParts(to);
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000,
  );
}

export type DueTone = "none" | "overdue" | "soon" | "upcoming" | "ok";

/** How urgent a due date is: late, within 3 days, within a week, or further away. */
export function dueTone(days: number | null): DueTone {
  if (days === null) return "none";
  if (days < 0) return "overdue";
  if (days <= 3) return "soon";
  if (days <= 7) return "upcoming";
  return "ok";
}

/** A fixed expense counts as paid when its last payment falls inside the cycle that ends on its next due date. */
export function paidThisCycle(
  lastPaidDay: string | null,
  nextDue: string | null,
  frequency: string,
): boolean {
  if (!lastPaidDay || !nextDue) return false;
  if (asFrequency(frequency) === "one_time") return true;
  return lastPaidDay >= shiftDay(nextDue, frequency, -1);
}

/** The due date after a payment: one cycle on from the due date or the payment day, whichever is later. Null leaves it alone. */
export function nextDueAfterPayment(
  frequency: string,
  nextDue: string | null,
  paidDay: string,
): string | null {
  if (asFrequency(frequency) === "one_time") return null;
  const base = nextDue && nextDue > paidDay ? nextDue : paidDay;
  return shiftDay(base, frequency, 1);
}

/** The month at a glance: income against the fixed plan plus what was really spent on variable costs. */
export function monthPicture(
  income: number,
  fixedPlan: number,
  variableSpent: number,
) {
  const commitments = fixedPlan + variableSpent;
  return {
    commitments,
    result: income - commitments,
    coverage: commitments > 0 ? income / commitments : 0,
  };
}

/** Why an expense or a transfer cannot be recorded, or null when it can. */
export function budgetWriteProblem(
  isAdmin: boolean,
  amount: number,
): "forbidden" | "amount" | null {
  if (!isAdmin) return "forbidden";
  if (!Number.isFinite(amount) || amount <= 0) return "amount";
  return null;
}

/** A transfer between balances touches the till on its cash side: cash leaving is a till exit, cash arriving a till entry. */
export function transferLegs(from: "cash" | "card", amount: number) {
  const value = Math.round(Math.abs(amount) * 100) / 100;
  return {
    tillType:
      from === "cash"
        ? ("adjustment_out" as const)
        : ("adjustment_in" as const),
    tillAmount: value,
    cardAmount: from === "card" ? -value : value,
  };
}

export const EXPENSE_PAGE = 30;

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * When an expense counts as paid. Today (or no day) is the moment it was recorded; an earlier day is filed at
 * local noon in the business's time zone. A day after today is refused.
 */
export function expensePaidAt(
  paidOn: string | undefined,
  today: string,
  now: Date,
  timeZone = "UTC",
): string | null {
  if (!paidOn || paidOn === today) return now.toISOString();
  if (paidOn > today) return null;
  const target = new Date(`${paidOn}T12:00:00.000Z`).getTime();
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  let instant = target;
  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = format.formatToParts(new Date(instant));
    const value = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value);
    const local = Date.UTC(
      value("year"),
      value("month") - 1,
      value("day"),
      value("hour"),
      value("minute"),
      value("second"),
    );
    instant += target - local;
  }
  return new Date(instant).toISOString();
}

/** What a balance has to move by to read the amount the owner counted; 0 when it already does. */
export function adjustmentDelta(current: number, target: number): number {
  return round2(target - current);
}

export type DebtTone = "settled" | "overdue" | "soon" | "pending";

/** What is still owed on a debt and how urgent it is: late, due within a week, or simply pending. */
export function debtStatus(
  debt: {
    amount: number;
    paid: number;
    settled: boolean;
    dueOn: string | null;
  },
  today: string,
) {
  const outstanding = debt.settled
    ? 0
    : round2(Math.max(0, debt.amount - debt.paid));
  const days = debt.dueOn ? daysBetween(today, debt.dueOn) : null;
  const tone: DebtTone = debt.settled
    ? "settled"
    : days === null
      ? "pending"
      : days < 0
        ? "overdue"
        : days <= 7
          ? "soon"
          : "pending";
  return { outstanding, daysUntilDue: debt.settled ? null : days, tone };
}

/** What the business owes in all, and how much of it is already late. */
export function debtTotals(debts: { outstanding: number; tone: string }[]) {
  let total = 0;
  let overdue = 0;
  for (const debt of debts) {
    total += debt.outstanding;
    if (debt.tone === "overdue") overdue += debt.outstanding;
  }
  return { total: round2(total), overdue: round2(overdue) };
}

/** A debt whose amount is edited is settled exactly when what was paid already covers it. */
export function debtSettled(amount: number, paid: number): boolean {
  return amount > 0 && paid >= amount - 0.001;
}

export const SETTLED_DEBTS_SHOWN = 50;
