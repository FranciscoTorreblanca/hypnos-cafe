import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { TableSchema } from "@/lib/api-schemas/orders";
import { apiDelete, apiError, apiGet, apiHandlers, apiPost, apiPut } from "@/lib/api-route";
import { arrangeTables, buildTables, nextTableNumber } from "@/lib/mobileOrders";

const TablesOutput = z.object({ tables: z.array(TableSchema) });

export const Route = createFileRoute("/api/public/tables")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listTables",
        output: TablesOutput,
        handler: async ({ supabase, userId }) => {
          const { loadCaller, loadActiveOrders, loadTableSettings, toApiOrder } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const [rows, settings] = await Promise.all([
            loadActiveOrders(supabase, caller),
            loadTableSettings(supabase, caller.businessId),
          ]);
          const orders = rows.map((row) => toApiOrder(row, caller));
          return { tables: buildTables(orders, settings.names, settings.order) };
        },
      }),
      apiPut({
        name: "reorderTables",
        // The table numbers in the order the room should list them.
        input: z.object({ numbers: z.array(z.number().int().min(1)).max(500) }),
        output: TablesOutput,
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadActiveOrders, loadTableSettings, toApiOrder, writeSetting } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const [rows, settings] = await Promise.all([
            loadActiveOrders(supabase, caller),
            loadTableSettings(supabase, caller.businessId),
          ]);
          const orders = rows.map((row) => toApiOrder(row, caller));
          const known = buildTables(orders, settings.names, settings.order).map((table) => table.number);
          const order = arrangeTables(input.numbers, known);
          await writeSetting(supabase, caller.businessId, "table_order", JSON.stringify(order));
          return { tables: buildTables(orders, settings.names, order) };
        },
      }),
      apiPost({
        name: "createTable",
        input: z.object({ name: z.string().trim().min(1).max(40) }),
        output: z.object({ number: z.number(), label: z.string() }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadActiveOrders, loadTableSettings, writeSetting } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const [rows, settings] = await Promise.all([
            loadActiveOrders(supabase, caller),
            loadTableSettings(supabase, caller.businessId),
          ]);
          const taken = [...rows.map((r) => r.table_number), ...Object.keys(settings.names).map(Number), ...settings.order];
          const number = nextTableNumber(taken.filter((n) => Number.isFinite(n)));
          await writeSetting(supabase, caller.businessId, "table_names", JSON.stringify({ ...settings.names, [String(number)]: input.name }));
          await writeSetting(supabase, caller.businessId, "table_order", JSON.stringify([...settings.order.filter((n) => n !== number), number]));
          return { number, label: input.name };
        },
      }),
      apiDelete({
        name: "deleteTable",
        input: z.object({ number: z.number().int().min(1) }),
        output: z.object({ number: z.number() }),
        handler: async ({ input, supabase, userId }) => {
          const { loadCaller, loadActiveOrders, loadTableSettings, writeSetting, toApiOrder } = await import("@/lib/mobileApi.server");
          const caller = await loadCaller(supabase, userId);
          const [rows, settings] = await Promise.all([
            loadActiveOrders(supabase, caller),
            loadTableSettings(supabase, caller.businessId),
          ]);
          // A table goes away only while nothing is on its account; an empty leftover order is closed with it.
          const here = rows.filter((r) => r.table_number === input.number).map((r) => toApiOrder(r, caller));
          if (here.some((o) => o.items.length > 0 && o.subtotal > 0)) throw apiError(409, "Table has an open order");
          for (const order of here) {
            const { error } = await supabase.from("orders").update({ status: "cancelled", cancel_reason: "Table deleted" }).eq("id", order.id);
            if (error) throw error;
          }
          const names = { ...settings.names };
          delete names[String(input.number)];
          await writeSetting(supabase, caller.businessId, "table_names", JSON.stringify(names));
          await writeSetting(supabase, caller.businessId, "table_order", JSON.stringify(settings.order.filter((n) => n !== input.number)));
          return { number: input.number };
        },
      }),
    ),
  },
});
