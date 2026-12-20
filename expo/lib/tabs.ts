import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import type { TextKey } from "./i18n";
import type { AppSession } from "./session";

export interface AppTab {
  name: string;
  title: TextKey;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  /** Who gets this tab; the rest never see it in the bar. */
  shown: (session: AppSession) => boolean;
}

/**
 * The app's main sections, in the web app's own order: tables, the Panel for admins, the guest WiFi where the business
 * keeps it on, and everything else under More. Shared by the phone's tab bar and Quick view's.
 */
export const tabs: AppTab[] = [
  { name: "(tables)", title: "tables", sf: { default: "square.grid.2x2", selected: "square.grid.2x2.fill" }, md: "table_restaurant", shown: () => true },
  { name: "panel", title: "panel", sf: { default: "chart.bar", selected: "chart.bar.fill" }, md: "bar_chart", shown: (s) => s.isAdmin && Boolean(s.currentBusinessId) },
  { name: "wifi", title: "wifi", sf: { default: "wifi", selected: "wifi" }, md: "wifi", shown: (s) => s.features.wifi && Boolean(s.currentBusinessId) },
  { name: "more", title: "more", sf: { default: "ellipsis.circle", selected: "ellipsis.circle.fill" }, md: "more_horiz", shown: () => true },
];

export function shownTabs(session: AppSession | null): Set<string> {
  return new Set(tabs.filter((tab) => (session ? tab.shown(session) : tab.name === "(tables)" || tab.name === "more")).map((tab) => tab.name));
}
