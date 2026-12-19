import type { supabaseAdmin } from "@/integrations/supabase/client.server";

type Admin = typeof supabaseAdmin;
type Remote = Record<string, unknown> & { id: string };

const BASE = "https://hypnos-tv.lovable.app/api/public/v1/taplist";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const pickId = (r: any): string | null => r?.id ?? r?.data?.id ?? r?.item?.id ?? r?.brand?.id ?? null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const pickList = (r: any, key: string): Remote[] => (Array.isArray(r) ? r : (r?.[key] ?? r?.data ?? []));

export async function tv(key: string, method: string, path: string, body?: unknown): Promise<unknown> {
  const res = await fetch(BASE + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new Error(`Hypnos TV ${method} ${path}: ${res.status} ${typeof data === "string" ? data : JSON.stringify(data)}`.slice(0, 400));
  return data;
}

export async function syncTapList(admin: Admin, key: string, businessId: string) {
  const { data: cfg } = await admin.from("tv_integrations").select("*").eq("business_id", businessId).maybeSingle();
  if (!cfg?.enabled || !cfg.taplist_category_id) return { ok: true, skipped: "disabled or no category" };

  const [{ data: items }, { data: biz }, { data: refs }] = await Promise.all([
    admin.from("menu_items").select("id,name,description,price,promo_price,image_url,is_available,beer_style,beer_abv,beer_brewery,created_at,tap_position,tv_brand_id,inventory_count,price_label")
      .eq("business_id", businessId).eq("category_id", cfg.taplist_category_id).order("tap_position", { ascending: true, nullsFirst: false }).order("name"),
    admin.from("businesses").select("currency").eq("id", businessId).single(),
    admin.from("tv_remote_refs").select("*").eq("business_id", businessId),
  ]);
  const list = items ?? [];
  const ids = list.map((i) => i.id);
  const { data: pres } = ids.length
    ? await admin.from("menu_item_presentations").select("*").in("menu_item_id", ids).order("display_order")
    : { data: [] };

  const refMap = new Map((refs ?? []).map((r) => [`${r.kind}:${r.local_key}`, r.remote_id]));
  const saveRef = async (kind: string, local_key: string, remote_id: string) => {
    refMap.set(`${kind}:${local_key}`, remote_id);
    await admin.from("tv_remote_refs").upsert({ business_id: businessId, kind, local_key, remote_id });
  };

  // Brands (by brewery name)
  const remoteBrands = pickList(await tv(key, "GET", "/brands"), "brands");
  const remoteBrandIds = new Set(remoteBrands.map((x) => x.id));
  const brewery = [...new Set(list.filter((i) => !i.tv_brand_id).map((i) => i.beer_brewery?.trim()).filter((n): n is string => Boolean(n)))];
  for (const name of brewery) {
    const k = name.toLowerCase();
    let rid = refMap.get(`brand:${k}`);
    if (rid && !remoteBrandIds.has(rid)) rid = undefined;
    if (!rid) {
      const existing = remoteBrands.find((x) => String(x["name"]).toLowerCase() === k);
      rid = existing?.id ?? pickId(await tv(key, "POST", "/brands", { name, logo_url: null })) ?? undefined;
      if (rid) await saveRef("brand", k, rid);
    }
  }

  // Items
  const signed: Record<string, string> = {};
  const paths = list.map((i) => i.image_url).filter((u): u is string => !!u && !/^https?:/.test(u));
  if (paths.length) {
    const { data: su } = await admin.storage.from("menu-images").createSignedUrls(paths, 60 * 60 * 24 * 365 * 5);
    for (const r of su ?? []) if (r.path && r.signedUrl) signed[r.path] = r.signedUrl;
  }
  const remoteItems = pickList(await tv(key, "GET", "/items"), "items");
  const remoteItemIds = new Set(remoteItems.map((x) => x.id));
  const order: string[] = [];
  const visible = list.filter((i) => i.is_available);
  for (const i of list) {
    const itemPres = (pres ?? []).filter((p) => p.menu_item_id === i.id);
    // Main price/promo always comes from the menu item itself; extra labelled prices follow.
    const presentations = [
      { label: i.price_label ?? "", price: Number(i.price), promo_price: i.promo_price, promo_label: null as string | null },
      ...itemPres.map((p) => ({ label: p.label, price: Number(p.price), promo_price: p.promo_price, promo_label: p.promo_label })),
    ];
    const brand = i.tv_brand_id
      ? (remoteBrandIds.has(i.tv_brand_id) ? i.tv_brand_id : null)
      : i.beer_brewery?.trim() ? refMap.get(`brand:${i.beer_brewery.trim().toLowerCase()}`) ?? null : null;
    const payload = {
      name: i.name, style: i.beer_style ?? "", abv: i.beer_abv, description: i.description ?? "",
      brand_id: brand, image_url: i.image_url ? (signed[i.image_url] ?? (/^https?:/.test(i.image_url) ? i.image_url : null)) : null,
      active: i.is_available, sold_out: i.inventory_count === 0,
    };
    let rid = refMap.get(`item:${i.id}`);
    if (rid && !remoteItemIds.has(rid)) rid = undefined;
    if (!rid) {
      if (!i.is_available) continue; // hidden: don't create
      rid = pickId(await tv(key, "POST", "/items", { ...payload, presentations })) ?? undefined;
      if (!rid) throw new Error("Hypnos TV did not return an item id");
      await saveRef("item", i.id, rid);
    } else {
      await tv(key, "PATCH", `/items/${rid}`, payload);
    }
    await tv(key, "PUT", `/items/${rid}/presentations`, presentations);
    if (i.is_available) order.push(rid);
  }

  // Remove remote items we created whose menu item left the category / was deleted
  const keep = new Set(ids);
  for (const r of refs ?? []) {
    if (r.kind === "item" && !keep.has(r.local_key)) {
      if (remoteItemIds.has(r.remote_id)) await tv(key, "DELETE", `/items/${r.remote_id}`).catch(() => null);
      await admin.from("tv_remote_refs").delete().eq("business_id", businessId).eq("kind", "item").eq("local_key", r.local_key);
    }
  }
  if (order.length) await tv(key, "PUT", "/items/order", { ids: order });
  await tv(key, "PATCH", "/settings", { currency: biz?.currency ?? "MXN" }).catch(() => null);

  await admin.from("tv_integrations").update({ last_synced_at: new Date().toISOString(), last_sync_error: null }).eq("business_id", businessId);
  return { ok: true, synced: visible.length, hidden: list.length - visible.length };
}
