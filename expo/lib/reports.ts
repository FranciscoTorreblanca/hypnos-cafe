import type { GetSalesSummaryOutput, GetScheduleOutput, ListOrderHistoryOutput, ListTillSessionsOutput } from "@/lib/api.gen";

import { onSessionReset } from "./session";

export type SalesSummary = GetSalesSummaryOutput;
export type HistoryOrder = ListOrderHistoryOutput["orders"][number];
export type TillSession = ListTillSessionsOutput["sessions"][number];
export type ScheduleDay = GetScheduleOutput["days"][number];

// The order a person tapped in the history, read by the screen that opens next.
let opened: HistoryOrder | null = null;

export function openHistoryOrder(order: HistoryOrder) {
  opened = order;
}

export function openedHistoryOrder(): HistoryOrder | null {
  return opened;
}

onSessionReset(() => {
  opened = null;
});
