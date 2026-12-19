import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

// Called by the database when stock runs low or out. The database proves who it
// is with a shared secret that only it and the server can read.
const Body = z.object({
  type: z.enum(["low_stock", "out_of_stock"]),
  business_id: z.string().uuid(),
  data: z.record(z.string(), z.unknown()).optional(),
});

function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const Route = createFileRoute("/api/public/push")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const given = request.headers.get("x-push-secret") ?? "";
        if (given.length < 32) return new Response("Unauthorized", { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: row } = await supabaseAdmin.from("internal_secrets").select("value").eq("name", "push_webhook_secret").maybeSingle();
        if (!row?.value || !sameSecret(given, row.value)) return new Response("Unauthorized", { status: 401 });

        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Invalid request", { status: 400 });
        try {
          const { deliverPush } = await import("@/lib/push.server");
          const result = await deliverPush(supabaseAdmin, parsed.data);
          return Response.json({ ok: true, sent: result.sent });
        } catch (error) {
          console.error("Push error:", error instanceof Error ? error.message : error);
          return new Response("Push failed", { status: 500 });
        }
      },
    },
  },
});
