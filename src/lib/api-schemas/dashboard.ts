import { z } from "zod/v4";

// Shapes the phone app reads for the Panel and the WiFi tab.
// Installed builds depend on them: add fields, never rename or remove.

export const DashboardSchema = z.object({
  // The business's own time zone decides where one day ends and the next begins.
  timeZone: z.string(),
  // Oldest first; the last one is today.
  days: z.array(z.object({ date: z.string(), sales: z.number(), tips: z.number(), charges: z.number(), events: z.array(z.string()) })),
  room: z.object({
    tablesOccupied: z.number(),
    tablesTotal: z.number(),
    pending: z.number(),
    inProgress: z.number(),
    ready: z.number(),
    served: z.number(),
  }),
});

export const WifiSchema = z.object({
  businessName: z.string(),
  // Empty when the business has not saved its network yet.
  ssid: z.string(),
  password: z.string(),
});
