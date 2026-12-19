import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { authorizedImagePaths, type PublishedImage } from "./menuImageAccess";

const Input = z.object({
  paths: z.array(z.string().min(1).max(1024)).max(100),
  expires_in: z.number().int().min(60).max(3600).default(3600),
});

/**
 * Signs menu image links. Team members get their business's images; anyone
 * else only gets the exact images linked to a published online menu.
 */
export const menuImageLinks = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<{ urls: Record<string, string> }> => {
    const { paths, expires_in } = data;
    if (paths.length === 0) return { urls: {} };
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");

    const token = getRequestHeader("authorization")?.replace(/^Bearer\s+/i, "");
    let userId: string | null = null;
    if (token && token.split(".").length === 3) {
      // An unverified token grants no private access; it can only use published images.
      const { data: u, error } = await admin.auth.getUser(token);
      if (!error && u.user) userId = u.user.id;
    }

    const businessIds = [...new Set(paths.map((p) => p.split("/")[0] ?? "").filter((id) => z.string().uuid().safeParse(id).success))];
    let memberBusinessIds: string[] = [];
    let isSuperAdmin = false;
    if (userId) {
      const [members, roles] = await Promise.all([
        admin.from("business_members").select("business_id").eq("user_id", userId).in("business_id", businessIds),
        admin.from("user_roles").select("role").eq("user_id", userId).eq("role", "super_admin"),
      ]);
      if (members.error || roles.error) throw new Error("Service unavailable");
      memberBusinessIds = (members.data ?? []).map((row) => row.business_id);
      isSuperAdmin = Boolean(roles.data?.length);
    }

    // The public branch only exposes exact image paths linked to published online menus.
    const [items, combos] = await Promise.all([
      admin.from("menu_entries").select("business_id,menu_items!inner(image_url,business_id),menus!inner(business_id,is_online,status)")
        .eq("menus.is_online", true).eq("menus.status", "published").in("menu_items.image_url", paths),
      admin.from("menu_entries").select("business_id,combos!inner(image_url,business_id),menus!inner(business_id,is_online,status)")
        .eq("menus.is_online", true).eq("menus.status", "published").in("combos.image_url", paths),
    ]);
    if (items.error || combos.error) throw new Error("Service unavailable");
    const publishedImages: PublishedImage[] = [];
    for (const row of items.data ?? []) {
      const item = row.menu_items;
      const menu = row.menus;
      if (item?.image_url && item.business_id === menu?.business_id && row.business_id === menu.business_id) {
        publishedImages.push({ path: item.image_url, businessId: menu.business_id });
      }
    }
    for (const row of combos.data ?? []) {
      const combo = row.combos;
      const menu = row.menus;
      if (combo?.image_url && combo.business_id === menu?.business_id && row.business_id === menu.business_id) {
        publishedImages.push({ path: combo.image_url, businessId: menu.business_id });
      }
    }
    const permitted = authorizedImagePaths(paths, memberBusinessIds, publishedImages, isSuperAdmin);
    if (permitted.length === 0) return { urls: {} };
    const { data: signed, error } = await admin.storage.from("menu-images").createSignedUrls(permitted, expires_in);
    if (error) throw new Error("Service unavailable");
    const urls: Record<string, string> = {};
    for (const row of signed ?? []) if (row.path && row.signedUrl) urls[row.path] = row.signedUrl;
    return { urls };
  });
