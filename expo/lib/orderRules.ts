// Pure order helpers for the phone, kept free of the network so they can be tested.

export interface PlatformPrice {
  platformId: string;
  price: number;
  isAvailable: boolean;
}

export interface PricedItem {
  price: number;
  promoPrice: number | null;
  isAvailable: boolean;
  platformPrices?: PlatformPrice[] | undefined;
}

/** What a product costs here: the platform's own price on a delivery order, otherwise the promotion or the menu price. */
export function priceFor(item: PricedItem, platformId?: string | undefined): number {
  const override = platformId ? item.platformPrices?.find((p) => p.platformId === platformId) : undefined;
  return override ? override.price : (item.promoPrice ?? item.price);
}

/** A product can be sold here when the menu has it and the platform has not switched it off. */
export function sellable(item: PricedItem, platformId?: string | undefined): boolean {
  const override = platformId ? item.platformPrices?.find((p) => p.platformId === platformId) : undefined;
  return item.isAvailable && override?.isAvailable !== false;
}

export interface ComboGroup {
  id: string;
  options: { menuItemId: string; isAvailable: boolean }[];
}

/** The pick for every choice group: what the person chose, else the first option still available. Null when a group has none left. */
export function comboPicks(groups: ComboGroup[], chosen: Record<string, string> | undefined): { groupId: string; menuItemId: string }[] | null {
  const picks: { groupId: string; menuItemId: string }[] = [];
  for (const group of groups) {
    const open = group.options.filter((option) => option.isAvailable);
    const pick = open.find((option) => option.menuItemId === chosen?.[group.id]) ?? open[0];
    if (!pick) return null;
    picks.push({ groupId: group.id, menuItemId: pick.menuItemId });
  }
  return picks;
}

/** A list with one entry moved a step up or down; unchanged at either end. */
export function moved<T>(list: T[], index: number, step: -1 | 1): T[] {
  const target = index + step;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return list;
  const next = [...list];
  const [entry] = next.splice(index, 1);
  if (entry === undefined) return list;
  next.splice(target, 0, entry);
  return next;
}

/** A discount as the server will apply it: the percentage first, then a fixed amount that never passes what is left. */
export function discountPreview(base: number, percent: number, amount: number): { percent: number; amount: number; total: number } {
  const pct = Math.min(100, Math.max(0, percent || 0));
  const after = base * (1 - pct / 100);
  const fixed = Math.min(Math.max(0, amount || 0), Math.round(after * 100) / 100);
  return { percent: pct, amount: fixed, total: Math.max(0, Math.round((after - fixed) * 100) / 100) };
}
