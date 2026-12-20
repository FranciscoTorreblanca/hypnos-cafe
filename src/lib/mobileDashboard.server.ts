import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";
import { fetchAllPages } from "./fetchAllPages";
import { loadTableSettings, type ApiCaller } from "./mobileApi.server";
import { DASHBOARD_DAYS, dailySeries, featureOn, roomStatus, type EventRow, type OpenOrderRow, type PaymentRow } from "./mobileDashboard";
import { requireAdmin } from "./mobileReports.server";

type Db = SupabaseClient<Database>;

/** Four weeks of daily sales and the room right now, for the business's admins. */
export async function loadDashboard(supabase: Db, caller: ApiCaller, now = new Date()) {
  requireAdmin(caller);
  // A day more than shown, so the oldest day is whole in any time zone.
  const since = new Date(now.getTime() - (DASHBOARD_DAYS + 1) * 86_400_000).toISOString();
  const [businessRes, payments, eventsRes, ordersRes, settings] = await Promise.all([
    supabase.from("businesses").select("timezone").eq("id", caller.businessId).maybeSingle(),
    // Every charge of the window, page after page: a busy month must not be cut short.
    fetchAllPages<PaymentRow>((from, to) =>
      supabase
        .from("payments")
        .select("amount, tip, created_at")
        .eq("business_id", caller.businessId)
        .gte("created_at", since)
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    supabase
      .from("events")
      .select("name, starts_at, ends_at")
      .eq("business_id", caller.businessId)
      .gte("ends_at", since)
      .lte("starts_at", now.toISOString())
      .order("starts_at")
      .order("id")
      .limit(500),
    supabase
      .from("orders")
      .select("table_number, status, is_delivery")
      .eq("business_id", caller.businessId)
      .not("status", "in", "(paid,cancelled,completed)")
      .order("created_at")
      .order("id")
      .limit(1000),
    loadTableSettings(supabase, caller.businessId),
  ]);
  if (businessRes.error) throw businessRes.error;
  if (eventsRes.error) throw eventsRes.error;
  if (ordersRes.error) throw ordersRes.error;
  const timeZone = businessRes.data?.timezone || "America/Mexico_City";
  const tableNumbers = Object.keys(settings.names).map(Number).filter((n) => Number.isFinite(n));
  return {
    timeZone,
    days: dailySeries(payments, (eventsRes.data ?? []) as EventRow[], timeZone, now),
    room: roomStatus((ordersRes.data ?? []) as OpenOrderRow[], tableNumbers),
  };
}

/** The guest network of the caller's business, for anyone on its team. */
export async function loadWifi(supabase: Db, caller: ApiCaller) {
  const [featuresRes, settingsRes] = await Promise.all([
    supabase.from("business_features").select("wifi").eq("business_id", caller.businessId).maybeSingle(),
    supabase
      .from("restaurant_settings")
      .select("key, value")
      .eq("business_id", caller.businessId)
      .in("key", ["wifi_ssid", "wifi_password", "restaurant_name"]),
  ]);
  if (featuresRes.error) throw featuresRes.error;
  if (settingsRes.error) throw settingsRes.error;
  if (!featureOn(featuresRes.data, "wifi")) throw apiError(403, "Not allowed");
  const value = (key: string) => (settingsRes.data ?? []).find((s) => s.key === key)?.value ?? "";
  return { businessName: value("restaurant_name"), ssid: value("wifi_ssid").trim(), password: value("wifi_password") };
}
