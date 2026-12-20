import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { apiError } from "./api-route";
import { ORDER_SELECT, toApiOrder, type ApiCaller, type OrderRow } from "./mobileApi.server";
import { deliveryMoney, deliverySteps } from "./mobileOrders";

type Db = SupabaseClient<Database>;

const DELIVERY_SELECT = `${ORDER_SELECT}, delivery_platform_id, delivery_status, external_ref`;

interface DeliveryRow extends OrderRow {
  delivery_platform_id: string | null;
  delivery_status: string | null;
  external_ref: string | null;
}

interface Platform {
  id: string;
  name: string;
  commissionPct: number;
  active: boolean;
}

/** Delivery is a section each business switches on; without it nobody reads or writes delivery orders. */
async function requireDelivery(supabase: Db, caller: ApiCaller) {
  const { data, error } = await supabase.from("business_features").select("delivery").eq("business_id", caller.businessId).maybeSingle();
  if (error) throw error;
  if (data?.delivery !== true) throw apiError(403, "Delivery is not enabled");
}

async function loadPlatforms(supabase: Db, caller: ApiCaller): Promise<Platform[]> {
  const { data, error } = await supabase
    .from("delivery_platforms")
    .select("id, name, commission_pct, is_active")
    .eq("business_id", caller.businessId)
    .order("name")
    .order("id")
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((p) => ({ id: p.id, name: p.name, commissionPct: Number(p.commission_pct), active: p.is_active }));
}

function toDelivery(row: DeliveryRow, platforms: Platform[], caller: ApiCaller) {
  const order = toApiOrder(row, caller);
  const platform = platforms.find((p) => p.id === row.delivery_platform_id);
  const pct = platform?.commissionPct ?? 0;
  return {
    order,
    platformId: row.delivery_platform_id,
    platformName: platform?.name ?? "Delivery",
    externalRef: row.external_ref ?? "",
    deliveryStatus: row.delivery_status ?? "accepted",
    commissionPct: pct,
    ...deliveryMoney(order.subtotal, pct),
    ...deliverySteps(row.status, row.delivery_status, order.items.length),
  };
}

async function loadRow(supabase: Db, caller: ApiCaller, orderId: string): Promise<DeliveryRow | null> {
  const { data, error } = await supabase
    .from("orders")
    .select(DELIVERY_SELECT)
    .eq("business_id", caller.businessId)
    .eq("is_delivery", true)
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as DeliveryRow | null;
}

/** The platforms the business sells through and its delivery orders not handed over yet. */
export async function loadDelivery(supabase: Db, caller: ApiCaller) {
  await requireDelivery(supabase, caller);
  const [platforms, ordersRes] = await Promise.all([
    loadPlatforms(supabase, caller),
    supabase
      .from("orders")
      .select(DELIVERY_SELECT)
      .eq("business_id", caller.businessId)
      .eq("is_delivery", true)
      .in("delivery_status", ["accepted", "ready"])
      .not("status", "in", "(cancelled,paid)")
      .order("created_at", { ascending: true })
      .order("id")
      .limit(500),
  ]);
  if (ordersRes.error) throw ordersRes.error;
  const rows = (ordersRes.data ?? []) as unknown as DeliveryRow[];
  return {
    platforms: platforms.filter((p) => p.active).map((p) => ({ id: p.id, name: p.name, commissionPct: p.commissionPct })),
    orders: rows.map((row) => toDelivery(row, platforms, caller)),
  };
}

/** Opens a delivery order once: a retried request with the same id changes nothing. */
export async function createDelivery(supabase: Db, caller: ApiCaller, input: { id: string; platformId: string; externalRef: string }) {
  await requireDelivery(supabase, caller);
  if (!(await loadRow(supabase, caller, input.id))) {
    const platforms = await loadPlatforms(supabase, caller);
    if (!platforms.some((p) => p.id === input.platformId && p.active)) throw apiError(400, "Unknown platform");
    // Delivery orders have no table; the web app files them under table 0 too.
    const { error } = await supabase.from("orders").insert({
      id: input.id,
      table_number: 0,
      created_by: caller.userId,
      is_delivery: true,
      delivery_platform_id: input.platformId,
      delivery_status: "accepted",
      external_ref: input.externalRef || null,
    });
    if (error) throw error;
  }
  return loadDelivery(supabase, caller);
}

/** Marks a delivery order ready, or handed over: handing over records the sale against the platform once. */
export async function advanceDelivery(supabase: Db, caller: ApiCaller, input: { orderId: string; status: "ready" | "delivered"; paymentId?: string | undefined }) {
  await requireDelivery(supabase, caller);
  const row = await loadRow(supabase, caller, input.orderId);
  if (!row) throw apiError(404, "Order not found");
  const order = toApiOrder(row, caller);
  const steps = deliverySteps(row.status, row.delivery_status, order.items.length);

  if (input.status === "ready") {
    if (row.delivery_status === "accepted") {
      if (!steps.canMarkReady) throw apiError(409, "Order has no items");
      const { data, error } = await supabase.from("orders").update({ delivery_status: "ready", status: "ready" }).eq("id", row.id).select("id");
      if (error) throw error;
      if (!data || data.length === 0) throw apiError(403, "Not allowed");
    }
    return loadDelivery(supabase, caller);
  }

  if (row.delivery_status !== "delivered") {
    if (!steps.canDeliver) throw apiError(409, row.status === "cancelled" ? "Order is cancelled" : "Order has no items");
    if (!input.paymentId) throw apiError(400, "Payment id is required");
    if (!row.delivery_platform_id) throw apiError(409, "Order has no platform");
    const { data: paid, error: paidError } = await supabase.from("payments").select("id").eq("order_id", row.id).limit(1);
    if (paidError) throw paidError;
    if (!paid || paid.length === 0) {
      // The platform owes the full sale; its commission is taken off in the reports and in Budget.
      const { error } = await supabase.from("payments").insert({
        id: input.paymentId,
        order_id: row.id,
        amount: order.subtotal,
        tip: 0,
        payment_method: "delivery",
        created_by: caller.userId,
        delivery_platform_id: row.delivery_platform_id,
      });
      if (error) throw error;
    }
    // The web app closes a handed-over delivery as served, and reports already read it that way.
    const { data, error } = await supabase.from("orders").update({ delivery_status: "delivered", status: "served" }).eq("id", row.id).select("id");
    if (error) throw error;
    if (!data || data.length === 0) throw apiError(403, "Not allowed");
  }
  return loadDelivery(supabase, caller);
}
