import { getTill, listKitchenItems, type GetTillOutput, type ListKitchenItemsOutput } from "@/lib/api.gen";

import { createResource } from "./resource";
import { onSessionReset } from "./session";

export type KitchenItem = ListKitchenItemsOutput["items"][number];
export type Till = GetTillOutput;

/** The dishes the kitchen owes, with how far this phone's clock is from the server's. */
export const kitchenStore = createResource(async () => {
  const answer = await listKitchenItems();
  return { items: answer.items, skew: Date.now() - Date.parse(answer.now) };
});

export const tillStore = createResource(getTill);

onSessionReset(() => {
  kitchenStore.reset();
  tillStore.reset();
});
