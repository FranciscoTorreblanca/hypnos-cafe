import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  type: z.enum(["order_paid", "order_cancelled", "low_stock", "out_of_stock", "test"]),
  data: z.record(z.string(), z.unknown()).optional(),
  business_id: z.string().uuid(),
  target_user_id: z.string().uuid().nullish(),
});

export type PushInput = z.input<typeof Input>;

/** Sends a notification to a business's subscribed devices. Only its team (or a super admin) may send. */
export const sendPushNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const [{ data: isMember }, { data: isSuper }] = await Promise.all([
      context.supabase.rpc("is_member_of", { _business_id: data.business_id }),
      context.supabase.rpc("is_super_admin"),
    ]);
    if (!isMember && !isSuper) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { deliverPush } = await import("./push.server");
    return deliverPush(supabaseAdmin, data);
  });
