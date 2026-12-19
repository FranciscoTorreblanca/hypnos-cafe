import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save_key"), business_id: z.string().uuid(), api_key: z.string().trim().min(8).max(500) }),
  z.object({ action: z.literal("clear_key"), business_id: z.string().uuid() }),
  z.object({ action: z.literal("test"), business_id: z.string().uuid() }),
  z.object({ action: z.literal("sync"), business_id: z.string().uuid() }),
  z.object({ action: z.literal("list_brands"), business_id: z.string().uuid() }),
  z.object({
    action: z.literal("save_brand"), business_id: z.string().uuid(), id: z.string().min(1).max(100).optional(),
    name: z.string().trim().min(1).max(120), logo_url: z.string().url().max(1000).nullable(),
  }),
  z.object({ action: z.literal("delete_brand"), business_id: z.string().uuid(), id: z.string().min(1).max(100) }),
]);

export type HypnosTvInput = z.input<typeof Input>;

export interface HypnosTvResult {
  ok: boolean;
  brand?: { id: string; name: string; logo_url: string | null };
  brands?: { id: string; name: string; logo_url: string | null }[];
  synced?: number;
  hidden?: number;
  skipped?: string;
}

/** Hypnos TV tap-list integration. The per-business API key never leaves the server. */
export const hypnosTv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data: b, context }): Promise<HypnosTvResult> => {
    const { data: isAdmin } = await context.supabase.rpc("can_manage_schedule", { _business_id: b.business_id });
    const { data: isMember } = await context.supabase.rpc("is_member_of", { _business_id: b.business_id });
    const readOnly = b.action === "sync" || b.action === "list_brands";
    if (!readOnly && !isAdmin) throw new Error("Forbidden");
    if (readOnly && !isAdmin && !isMember) throw new Error("Forbidden");

    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
    const { tv, pickId, pickList, syncTapList } = await import("./hypnosTv.server");

    if (b.action === "save_key") {
      await tv(b.api_key, "GET", "/settings"); // validate before saving
      await admin.from("tv_integration_secrets").upsert({ business_id: b.business_id, api_key: b.api_key, updated_at: new Date().toISOString() });
      await admin.from("tv_integrations").upsert({ business_id: b.business_id, has_api_key: true, last_sync_error: null, updated_at: new Date().toISOString() });
      // Different TV account: forget old remote ids
      await admin.from("tv_remote_refs").delete().eq("business_id", b.business_id);
      return { ok: true };
    }
    if (b.action === "clear_key") {
      await admin.from("tv_integration_secrets").delete().eq("business_id", b.business_id);
      await admin.from("tv_integrations").upsert({ business_id: b.business_id, has_api_key: false, enabled: false });
      await admin.from("tv_remote_refs").delete().eq("business_id", b.business_id);
      return { ok: true };
    }

    const { data: sec } = await admin.from("tv_integration_secrets").select("api_key").eq("business_id", b.business_id).maybeSingle();
    if (!sec) throw new Error("No API key configured");
    const key = sec.api_key;

    if (b.action === "test") {
      await tv(key, "GET", "/settings");
      return { ok: true };
    }
    if (b.action === "list_brands") {
      const brands = pickList(await tv(key, "GET", "/brands"), "brands").map((x) => ({
        id: String(x.id), name: String(x["name"] ?? ""), logo_url: (x["logo_url"] as string | null) ?? null,
      }));
      return { ok: true, brands };
    }
    if (b.action === "save_brand") {
      const body = { name: b.name, logo_url: b.logo_url };
      const r = b.id ? await tv(key, "PATCH", `/brands/${encodeURIComponent(b.id)}`, body) : await tv(key, "POST", "/brands", body);
      return { ok: true, brand: { id: pickId(r) ?? b.id ?? "", name: b.name, logo_url: b.logo_url } };
    }
    if (b.action === "delete_brand") {
      await tv(key, "DELETE", `/brands/${encodeURIComponent(b.id)}`);
      await admin.from("menu_items").update({ tv_brand_id: null }).eq("business_id", b.business_id).eq("tv_brand_id", b.id);
      return { ok: true };
    }

    try {
      return await syncTapList(admin, key, b.business_id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await admin.from("tv_integrations").update({ last_sync_error: msg }).eq("business_id", b.business_id);
      throw new Error(msg);
    }
  });
