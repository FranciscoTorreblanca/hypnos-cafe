import type { AndroidSymbol, SFSymbol } from "expo-symbols";

import type { TextKey } from "./i18n";

/** The app's main sections, shared by the phone's tab bar and Quick view's. */
export const tabs: { name: string; title: TextKey; sf: { default: SFSymbol; selected: SFSymbol }; md: AndroidSymbol }[] = [
  { name: "(tables)", title: "tables", sf: { default: "square.grid.2x2", selected: "square.grid.2x2.fill" }, md: "table_restaurant" },
  { name: "kitchen", title: "kitchen", sf: { default: "flame", selected: "flame.fill" }, md: "local_fire_department" },
  { name: "till", title: "till", sf: { default: "banknote", selected: "banknote.fill" }, md: "payments" },
  { name: "more", title: "account", sf: { default: "person.crop.circle", selected: "person.crop.circle.fill" }, md: "account_circle" },
];
