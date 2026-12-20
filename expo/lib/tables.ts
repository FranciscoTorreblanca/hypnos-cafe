import { getMenu, listTables, type GetMenuOutput, type ListTablesOutput } from "@/lib/api.gen";

import { createResource } from "./resource";
import { onSessionReset } from "./session";

export type Table = ListTablesOutput["tables"][number];
export type Order = NonNullable<Table["order"]>;
export type OrderItem = Order["items"][number];
export type MenuItem = GetMenuOutput["items"][number];
export type Combo = GetMenuOutput["combos"][number];

export const tablesStore = createResource(async () => (await listTables()).tables);
export const menuStore = createResource(getMenu);

onSessionReset(() => {
  tablesStore.reset();
  menuStore.reset();
});

const CLOSED = ["paid", "cancelled"];

/** Puts the server's latest copy of one order into the shared tables, or takes it out once it is closed. */
export function putOrder(order: Order) {
  tablesStore.mutate((tables) => {
    const closed = CLOSED.includes(order.status);
    let found = false;
    const next = tables.map((table) => {
      if (table.number !== order.tableNumber) return table;
      found = true;
      if (table.order?.id === order.id) {
        if (!closed) return { ...table, order };
        const [promoted = null, ...rest] = table.subOrders;
        return { ...table, order: promoted, subOrders: rest };
      }
      if (table.subOrders.some((sub) => sub.id === order.id)) {
        return {
          ...table,
          subOrders: closed ? table.subOrders.filter((sub) => sub.id !== order.id) : table.subOrders.map((sub) => (sub.id === order.id ? order : sub)),
        };
      }
      if (closed) return table;
      return table.order ? { ...table, subOrders: [...table.subOrders, order] } : { ...table, order };
    });
    if (!found && !closed) next.push({ number: order.tableNumber, label: String(order.tableNumber), order, subOrders: [] });
    return next;
  });
}

export function closeOrder(tableNumber: number, orderId: string) {
  const table = tablesStore.get().data?.find((t) => t.number === tableNumber);
  const order = table?.order?.id === orderId ? table.order : table?.subOrders.find((sub) => sub.id === orderId);
  if (order) putOrder({ ...order, status: "paid" });
}

export function findTable(tables: Table[] | null, number: number): Table | undefined {
  return tables?.find((table) => table.number === number);
}

export function findOrder(table: Table | undefined, orderId: string | undefined): Order | null {
  if (!table) return null;
  if (!orderId) return table.order;
  if (table.order?.id === orderId) return table.order;
  return table.subOrders.find((sub) => sub.id === orderId) ?? null;
}
