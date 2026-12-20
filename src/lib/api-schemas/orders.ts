import { z } from "zod/v4";

// Shapes the phone app reads. Installed builds depend on them: add fields, never rename or remove.

export const OrderItemSchema = z.object({
  id: z.string(),
  menuItemId: z.string(),
  name: z.string(),
  nameEn: z.string(),
  quantity: z.number(),
  unitPrice: z.number(),
  discountPct: z.number(),
  discountAmount: z.number(),
  lineTotal: z.number(),
  notes: z.string(),
  // pending, in_progress, ready, served… kept open so a new status never breaks an installed build.
  status: z.string(),
  comboGroupId: z.string().nullable(),
  comboName: z.string().nullable(),
  comboNameEn: z.string().nullable(),
  canRemove: z.boolean(),
  // Admins may discount this product on its own; never one that came inside a combo.
  canDiscount: z.boolean(),
  createdAt: z.string(),
});

export const OrderSchema = z.object({
  id: z.string(),
  tableNumber: z.number(),
  parentOrderId: z.string().nullable(),
  status: z.string(),
  items: z.array(OrderItemSchema),
  subtotal: z.number(),
  generalDiscountPct: z.number(),
  generalDiscountAmount: z.number(),
  total: z.number(),
  createdAt: z.string(),
  canAddItems: z.boolean(),
  canSend: z.boolean(),
  canPay: z.boolean(),
  canCancel: z.boolean(),
  canSplit: z.boolean(),
});

export const TableSchema = z.object({
  number: z.number(),
  label: z.string(),
  order: OrderSchema.nullable(),
  subOrders: z.array(OrderSchema),
});

export const SessionSchema = z.object({
  userId: z.string(),
  email: z.string(),
  fullName: z.string(),
  isAdmin: z.boolean(),
  // False for accounts that only belong to the loyalty program.
  isStaff: z.boolean(),
  businesses: z.array(z.object({ id: z.string(), name: z.string() })),
  currentBusinessId: z.string().nullable(),
  // True when the business asks staff to clock in and this person has not yet.
  attendanceRequired: z.boolean(),
  // Sections the active business keeps on, and whether this person may open the till.
  features: z.object({ wifi: z.boolean(), kitchen: z.boolean(), delivery: z.boolean() }),
  canUseTill: z.boolean(),
});

export const MenuSchema = z.object({
  categories: z.array(z.object({ id: z.string(), name: z.string(), nameEn: z.string() })),
  items: z.array(
    z.object({
      id: z.string(),
      categoryId: z.string().nullable(),
      name: z.string(),
      nameEn: z.string(),
      price: z.number(),
      promoPrice: z.number().nullable(),
      isAvailable: z.boolean(),
      addons: z.array(z.object({ id: z.string(), name: z.string(), nameEn: z.string(), extraPrice: z.number() })),
      // What a delivery platform charges for this product, where it has its own price or is switched off there.
      platformPrices: z.array(z.object({ platformId: z.string(), price: z.number(), isAvailable: z.boolean() })),
    }),
  ),
  // Bundles sold at one price: fixed products plus one pick from each choice group.
  combos: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      nameEn: z.string(),
      price: z.number(),
      items: z.array(z.object({ menuItemId: z.string(), name: z.string(), nameEn: z.string(), quantity: z.number() })),
      groups: z.array(
        z.object({
          id: z.string(),
          label: z.string(),
          labelEn: z.string(),
          options: z.array(z.object({ menuItemId: z.string(), name: z.string(), nameEn: z.string(), isAvailable: z.boolean() })),
        }),
      ),
    }),
  ),
});

export const DeliveryOrderSchema = z.object({
  order: OrderSchema,
  platformId: z.string().nullable(),
  platformName: z.string(),
  externalRef: z.string(),
  // accepted, ready or delivered; kept open for new ones.
  deliveryStatus: z.string(),
  commissionPct: z.number(),
  commission: z.number(),
  // What reaches the business after the platform's commission.
  net: z.number(),
  canAddItems: z.boolean(),
  canMarkReady: z.boolean(),
  canDeliver: z.boolean(),
});

export const DeliverySchema = z.object({
  platforms: z.array(z.object({ id: z.string(), name: z.string(), commissionPct: z.number() })),
  // Orders not handed over yet, oldest first.
  orders: z.array(DeliveryOrderSchema),
});
