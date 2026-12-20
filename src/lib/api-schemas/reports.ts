import { z } from "zod/v4";

// Shapes the phone app reads for the sales panel, order history, past till shifts and the schedule.
// Installed builds depend on them: add fields, never rename or remove.

export const SalesSummarySchema = z.object({
  grossSales: z.number(),
  netRevenue: z.number(),
  tips: z.number(),
  payments: z.number(),
  orders: z.number(),
  itemsSold: z.number(),
  averageTicket: z.number(),
  methods: z.array(z.object({ method: z.string(), count: z.number(), gross: z.number(), net: z.number() })),
  topItems: z.array(z.object({ id: z.string(), name: z.string(), nameEn: z.string(), quantity: z.number(), revenue: z.number() })),
});

export const HistoryOrderSchema = z.object({
  id: z.string(),
  tableNumber: z.number(),
  tableLabel: z.string(),
  // paid, cancelled, served… kept open so a new status never breaks an installed build.
  status: z.string(),
  isDelivery: z.boolean(),
  isSubOrder: z.boolean(),
  subtotal: z.number(),
  discount: z.number(),
  total: z.number(),
  paid: z.number(),
  tip: z.number(),
  createdAt: z.string(),
  waiter: z.string(),
  cancelReason: z.string(),
  items: z.array(z.object({ id: z.string(), name: z.string(), nameEn: z.string(), quantity: z.number(), lineTotal: z.number(), notes: z.string() })),
  payments: z.array(z.object({ id: z.string(), method: z.string(), amount: z.number(), tip: z.number(), createdAt: z.string() })),
});

export const TillSessionSchema = z.object({
  id: z.string(),
  openedAt: z.string(),
  closedAt: z.string(),
  openingFloat: z.number(),
  cashSales: z.number(),
  cashIn: z.number(),
  cashOut: z.number(),
  expected: z.number(),
  counted: z.number(),
  difference: z.number(),
  notes: z.string(),
  closedBy: z.string(),
  methods: z.array(z.object({ method: z.string(), count: z.number(), amount: z.number(), tip: z.number() })),
});

export const ScheduleSchema = z.object({
  // False when no schedule employee is tied to this account, so there is no "my shifts".
  linked: z.boolean(),
  days: z.array(
    z.object({
      date: z.string(),
      closed: z.boolean(),
      open: z.string(),
      close: z.string(),
      shifts: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          mine: z.boolean(),
          start: z.string(),
          end: z.string(),
          notes: z.string(),
          opens: z.boolean(),
          closes: z.boolean(),
          exception: z.boolean(),
        }),
      ),
    }),
  ),
});
