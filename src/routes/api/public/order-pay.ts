import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { overcharges, paymentProblem, round2 } from "@/lib/mobileOrders";

const Part = z.object({
  // Chosen by the phone so a retried request never charges twice.
  id: z.uuid(),
  method: z.enum(["cash", "card", "transfer"]),
  amount: z.number().min(0).max(10_000_000),
  tip: z.number().min(0).max(10_000_000),
  reference: z.string().trim().max(120).optional(),
});

export const Route = createFileRoute("/api/public/order-pay")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "payOrder",
        input: z.object({
          orderId: z.uuid(),
          parts: z.array(Part).min(1).max(6),
        }),
        output: z.object({
          orderId: z.string(),
          status: z.string(),
          charged: z.number(),
          tip: z.number(),
        }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadOrder, notify, callerName } =
            await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const order = await loadOrder(supabase, caller, input.orderId);
          const parts = input.parts
            .map((p) => ({
              ...p,
              amount: round2(p.amount),
              tip: round2(p.tip),
            }))
            .filter((p) => p.amount > 0 || p.tip > 0);
          const charged = round2(parts.reduce((s, p) => s + p.amount, 0));
          const tip = round2(parts.reduce((s, p) => s + p.tip, 0));

          const { data: existing, error: existingError } = await supabase
            .from("payments")
            .select("id, amount, created_at")
            .eq("order_id", order.id);
          if (existingError) throw existingError;
          const replay =
            parts.length > 0 &&
            parts.every((p) => (existing ?? []).some((e) => e.id === p.id));

          if (!replay) {
            if (!order.canPay)
              throw apiError(
                409,
                order.status === "paid"
                  ? "Order is already paid"
                  : "Order cannot be charged yet",
              );
            const problem = paymentProblem(parts, order.total);
            if (problem === "empty") throw apiError(400, "Nothing to charge");
            if (problem === "mismatch")
              throw apiError(400, "Amounts do not add up to the total");
            // A check is charged once. Payments older than every product on it belong to an earlier round of a reopened order.
            const prior = (existing ?? []).map((e) => ({
              amount: Number(e.amount || 0),
              createdAt: e.created_at,
            }));
            const itemTimes = order.items.map((i) => i.createdAt);
            if (overcharges(prior, itemTimes, charged, order.total))
              throw apiError(409, "Order is already paid");
            const { error } = await supabase.from("payments").insert(
              parts.map((p) => ({
                id: p.id,
                order_id: order.id,
                amount: p.amount,
                tip: p.tip,
                payment_method: p.method,
                created_by: userId,
                evidence_reference:
                  p.method === "transfer" ? p.reference || null : null,
              })),
            );
            if (error) throw error;
          }

          if (order.status !== "paid") {
            const { data, error } = await supabase
              .from("orders")
              .update({ status: "paid" })
              .eq("id", order.id)
              .select("id");
            if (error) throw error;
            if (!data || data.length === 0) throw apiError(403, "Not allowed");
          }
          if (!replay) {
            await notify("order_paid", caller.businessId, {
              amount: charged,
              tip,
              payment_method:
                parts.length > 1 ? "split" : (parts[0]?.method ?? ""),
              waiter_name: await callerName(supabase, userId),
              table_number: order.tableNumber,
              order_id: order.id,
              paid_at: new Date().toISOString(),
            });
          }
          return { orderId: order.id, status: "paid", charged, tip };
        },
      }),
    ),
  },
});
