export type Pace = "untimed" | "on_time" | "near_limit" | "late";

/** How a dish stands against its cooking time; the same rule the server and the web kitchen use. */
export function paceOf(elapsedSeconds: number, targetSeconds: number | null, warnSeconds = 60): Pace {
  if (!targetSeconds || targetSeconds <= 0) return "untimed";
  if (elapsedSeconds >= targetSeconds) return "late";
  if (elapsedSeconds >= targetSeconds - warnSeconds) return "near_limit";
  return "on_time";
}

/** A wait as a clock: 4:07, or 1:02:15 past the hour. */
export function clockText(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** A two-method payment: the first amount must leave something for the second. */
export function splitAmounts(due: number, first: number): { first: number; second: number } | null {
  const a = Math.round(first * 100) / 100;
  const b = Math.round((due - a) * 100) / 100;
  return a > 0 && b > 0 ? { first: a, second: b } : null;
}
