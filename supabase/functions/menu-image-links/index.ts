import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { authorizedImagePaths, type PublishedImage } from "./access.ts";

const Body = z.object({
  paths: z.array(z.string().min(1).max(1024)).max(100),
  expires_in: z.number().int().min(60).max(3600).default(3600),
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return json({ error: "Invalid request" }, 400);
    const { paths, expires_in } = parsed.data;
    if (paths.length === 0) return json({ urls: {} });
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !anonKey || !serviceKey) return json({ error: "Service unavailable" }, 503);
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    let userId: string | null = null;
    if (token && token !== anonKey) {
      const { data, error } = await admin.auth.getUser(token);
      // Public clients also send a publishable bearer key. An unverified
      // token grants no private access; it can only use published images.
      if (!error && data.user) userId = data.user.id;
    }

    const businessIds = [...new Set(paths.map((path) => path.split("/")[0]).filter((id) => z.string().uuid().safeParse(id).success))];
    let memberBusinessIds: string[] = [];
    let isSuperAdmin = false;
    if (userId) {
      const [members, roles] = await Promise.all([
        admin.from("business_members").select("business_id").eq("user_id", userId).in("business_id", businessIds),
        admin.from("user_roles").select("role").eq("user_id", userId).eq("role", "super_admin"),
      ]);
      if (members.error || roles.error) return json({ error: "Service unavailable" }, 503);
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
    if (items.error || combos.error) return json({ error: "Service unavailable" }, 503);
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
    if (permitted.length === 0) return json({ urls: {} });
    const { data, error } = await admin.storage.from("menu-images").createSignedUrls(permitted, expires_in);
    if (error) return json({ error: "Service unavailable" }, 503);
    const urls: Record<string, string> = {};
    for (const row of data ?? []) if (row.path && row.signedUrl) urls[row.path] = row.signedUrl;
    return json({ urls });
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
});