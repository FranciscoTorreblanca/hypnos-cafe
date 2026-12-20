// Pure schedule rules shared by the web screens and the phone API. No database access here.

export type ScheduleShift = { id: string; employee_id: string; weekday: number; start_time: string; end_time: string; notes: string };
export type ScheduleException = { id: string; employee_id: string; date: string; kind: "off" | "shift"; start_time: string | null; end_time: string | null; notes: string };
export type DayHours = { open: string; close: string; closed: boolean };
export type OpeningHours = Record<string, DayHours>; // key: weekday 0=Mon..6=Sun

export const DEFAULT_HOURS: OpeningHours = Object.fromEntries(
  Array.from({ length: 7 }, (_, i) => [String(i), { open: "08:00", close: "22:00", closed: false }]),
);

export const weekdayOf = (d: Date) => (d.getDay() + 6) % 7;
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const hhmm = (t?: string | null | undefined) => (t ?? "").slice(0, 5);

export type ResolvedShift = { employee_id: string; start: string; end: string; notes: string; exception: boolean; opens: boolean; closes: boolean };

/** Shifts for a given date: date exceptions replace the weekly template for that employee. */
export function shiftsForDate(
  date: Date,
  data: { shifts: ScheduleShift[]; exceptions: ScheduleException[]; hours: OpeningHours },
  employeeIds: string[],
): ResolvedShift[] {
  const wd = weekdayOf(date);
  const ds = isoDate(date);
  const h = data.hours[String(wd)];
  const out: ResolvedShift[] = [];
  for (const id of employeeIds) {
    const exc = data.exceptions.filter((x) => x.employee_id === id && x.date === ds);
    const rows = exc.length
      ? exc.filter((x) => x.kind === "shift" && x.start_time && x.end_time).map((x) => ({ start: hhmm(x.start_time), end: hhmm(x.end_time), notes: x.notes, exception: true }))
      : data.shifts.filter((s) => s.employee_id === id && s.weekday === wd).map((s) => ({ start: hhmm(s.start_time), end: hhmm(s.end_time), notes: s.notes, exception: false }));
    for (const r of rows) {
      out.push({
        employee_id: id, ...r,
        opens: !!h && !h.closed && r.start <= h.open,
        closes: !!h && !h.closed && r.end >= h.close,
      });
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
