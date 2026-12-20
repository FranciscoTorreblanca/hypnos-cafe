import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type ScheduleEmployee = { id: string; business_id: string; user_id: string | null; name: string; phone: string; color: string; is_active: boolean };
import { DEFAULT_HOURS, type OpeningHours, type ScheduleException, type ScheduleShift } from "@/lib/scheduleRules";

export { DEFAULT_HOURS, hhmm, isoDate, shiftsForDate, weekdayOf } from "@/lib/scheduleRules";
export type { DayHours, OpeningHours, ResolvedShift, ScheduleException, ScheduleShift } from "@/lib/scheduleRules";

const sb = supabase as any;

export function useScheduleData() {
  const { currentBusinessId } = useAuth();
  const qc = useQueryClient();
  const key = ["schedule", currentBusinessId];
  const q = useQuery({
    queryKey: key,
    enabled: !!currentBusinessId,
    queryFn: async () => {
      const [e, s, x, h] = await Promise.all([
        sb.from("schedule_employees").select("*").eq("business_id", currentBusinessId).order("name"),
        sb.from("schedule_shifts").select("*").eq("business_id", currentBusinessId).order("start_time"),
        sb.from("schedule_exceptions").select("*").eq("business_id", currentBusinessId).order("date"),
        sb.from("restaurant_settings").select("value").eq("business_id", currentBusinessId).eq("key", "opening_hours").maybeSingle(),
      ]);
      for (const r of [e, s, x]) if (r.error) throw r.error;
      let hours: OpeningHours = DEFAULT_HOURS;
      try { if (h.data?.value) hours = { ...DEFAULT_HOURS, ...JSON.parse(h.data.value) }; } catch { /* ignore */ }
      return {
        employees: (e.data ?? []) as ScheduleEmployee[],
        shifts: (s.data ?? []) as ScheduleShift[],
        exceptions: (x.data ?? []) as ScheduleException[],
        hours,
      };
    },
  });
  return { ...q, reload: () => qc.invalidateQueries({ queryKey: key }) };
}

