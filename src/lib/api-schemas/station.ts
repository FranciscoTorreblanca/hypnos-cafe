import { z } from "zod/v4";

// Shapes the phone app reads for kitchen and till. Installed builds depend on them: add fields, never rename or remove.

export const KitchenItemSchema = z.object({
  id: z.string(),
  orderId: z.string(),
  tableNumber: z.number(),
  tableLabel: z.string(),
  isDelivery: z.boolean(),
  name: z.string(),
  nameEn: z.string(),
  quantity: z.number(),
  notes: z.string(),
  // pending or in_progress today; kept open so a new status never breaks an installed build.
  status: z.string(),
  receivedAt: z.string(),
  startedAt: z.string().nullable(),
  targetSeconds: z.number().nullable(),
  warningSeconds: z.number(),
});

export const TillSchema = z.object({
  balance: z.number(),
  // Opening and closing the till: admins and billing staff.
  canManage: z.boolean(),
  // Adding or taking cash by hand: admins.
  canAdjust: z.boolean(),
  session: z
    .object({
      id: z.string(),
      openedAt: z.string(),
      openingFloat: z.number(),
      cashSales: z.number(),
      cashIn: z.number(),
      cashOut: z.number(),
      expectedCash: z.number(),
      methods: z.array(z.object({ method: z.string(), count: z.number(), amount: z.number(), tip: z.number() })),
    })
    .nullable(),
  movements: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      amount: z.number(),
      signedAmount: z.number(),
      note: z.string(),
      by: z.string(),
      createdAt: z.string(),
    }),
  ),
  categories: z.array(z.object({ id: z.string(), name: z.string(), nameEn: z.string() })),
});
