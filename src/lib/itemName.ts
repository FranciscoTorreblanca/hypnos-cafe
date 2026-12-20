/** "<brand> - <name>" when the item has a brand (avoids repeating it if the name already starts with it). */
export const itemDisplayName = (
  item: { name?: string | null | undefined; beer_brewery?: string | null | undefined } | null | undefined,
  name?: string | null | undefined,
): string => {
  const n = (name ?? item?.name ?? "").trim();
  const b = (item?.beer_brewery ?? "").trim();
  if (!b || n.toLowerCase().startsWith(b.toLowerCase())) return n;
  return `${b} - ${n}`;
};
