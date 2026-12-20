import { listDeliveryOrders, type ListDeliveryOrdersOutput } from "@/lib/api.gen";

import { t, type TextKey } from "./i18n";
import { createResource } from "./resource";
import { onSessionReset } from "./session";

export type Delivery = ListDeliveryOrdersOutput;
export type DeliveryOrder = Delivery["orders"][number];

/** The business's platforms and its delivery orders not handed over yet. */
export const deliveryStore = createResource(listDeliveryOrders);

onSessionReset(() => deliveryStore.reset());

/** Puts the server's answer to a delivery action on screen; ignored once the business changed and the store was emptied. */
export function applyDelivery(delivery: Delivery) {
  deliveryStore.mutate(() => delivery);
}

const STATUS: Record<string, TextKey> = { accepted: "dl_accepted", ready: "dl_ready", delivered: "dl_delivered" };

export function deliveryStatusText(status: string): string {
  const key = STATUS[status];
  return key ? t(key) : status;
}

/** How staff name a delivery order: the platform and its own order number when there is one. */
export function deliveryTitle(order: DeliveryOrder): string {
  return order.externalRef ? `${order.platformName} ${order.externalRef}` : order.platformName;
}

export function deliveryCount(n: number): string {
  return n === 0 ? t("deliveryNone") : n === 1 ? t("deliveryActiveOne") : t("deliveryActive", { n });
}
