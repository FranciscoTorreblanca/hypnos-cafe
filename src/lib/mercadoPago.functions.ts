import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  device_id: z.string().min(1).max(200),
  amount: z.number().positive().max(10_000_000),
  description: z.string().max(200).optional(),
  external_reference: z.string().max(200).optional(),
  business_id: z.string().uuid(),
});

/** Sends a charge to the business's Mercado Pago Point terminal. Team members only. */
export const createPointPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isMember } = await context.supabase.rpc("is_member_of", { _business_id: data.business_id });
    if (!isMember) throw new Error("Forbidden");
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");

    // Prefer the per-business token; fall back to the legacy settings entry.
    const { data: business } = await admin.from("businesses").select("mp_access_token").eq("id", data.business_id).maybeSingle();
    let accessToken = business?.mp_access_token ?? null;
    if (!accessToken) {
      const { data: tokenSetting } = await admin.from("restaurant_settings").select("value")
        .eq("business_id", data.business_id).eq("key", "mp_access_token_encrypted").maybeSingle();
      accessToken = tokenSetting?.value ?? null;
    }
    if (!accessToken) throw new Error("Mercado Pago access token not configured for this business");

    const response = await fetch(
      `https://api.mercadopago.com/point/integration-api/devices/${encodeURIComponent(data.device_id)}/payment-intents`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Math.round(data.amount * 100) / 100,
          description: data.description || "Pago",
          external_reference: data.external_reference || "",
          print_on_terminal: true,
        }),
      },
    );
    const result = (await response.json().catch(() => null)) as { message?: string; id?: string } | null;
    if (!response.ok) {
      console.error("Mercado Pago error:", response.status, result?.message);
      throw new Error(result?.message || "Mercado Pago API error");
    }
    return { success: true, intent_id: result?.id ?? null };
  });
