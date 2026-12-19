import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const AdminInput = z.object({
  action: z.enum(["reset_password", "toggle_active"]),
  member_id: z.string().uuid(),
  user_id: z.string().uuid().nullish(),
  email: z.string().trim().email().max(255).nullish(),
});

/** Admin actions on a loyalty member: send a password reset or (de)activate the account. */
export const loyaltyAdminAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AdminInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin");
    if (!isAdmin) throw new Error("Not authorized");
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");

    if (data.action === "reset_password") {
      if (!data.email) throw new Error("Email and member_id required");
      let targetUserId = data.user_id ?? null;
      if (!targetUserId) {
        const { data: created, error: createError } = await admin.auth.admin.createUser({
          email: data.email, password: crypto.randomUUID() + "Aa1!", email_confirm: true,
        });
        if (createError || !created.user) throw new Error(createError?.message ?? "Could not create user");
        targetUserId = created.user.id;
        const { error: linkError } = await admin.from("loyalty_members").update({ user_id: targetUserId }).eq("id", data.member_id);
        if (linkError) throw new Error(linkError.message);
      }
      const origin = getRequestHeader("origin") || process.env["SITE_URL"] || "";
      const { error } = await admin.auth.resetPasswordForEmail(data.email, { redirectTo: `${origin}/reset-password` });
      if (error) throw new Error(error.message);
      return { success: true, user_id: targetUserId, is_active: null as boolean | null };
    }

    if (!data.user_id) throw new Error("member_id and user_id required");
    const { data: member, error: fetchErr } = await admin.from("loyalty_members").select("is_active").eq("id", data.member_id).single();
    if (fetchErr) throw new Error(fetchErr.message);
    const newStatus = !member.is_active;
    const { error: updateErr } = await admin.from("loyalty_members").update({ is_active: newStatus }).eq("id", data.member_id);
    if (updateErr) throw new Error(updateErr.message);
    const { error: authErr } = await admin.auth.admin.updateUserById(data.user_id, { ban_duration: newStatus ? "none" : "876000h" });
    if (authErr) throw new Error(authErr.message);
    return { success: true, user_id: data.user_id, is_active: newStatus as boolean | null };
  });

const SignupInput = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(255),
  password: z.string().min(6).max(200),
  phone: z.string().trim().max(40).optional(),
  business_id: z.string().uuid().nullish(),
  business_slug: z.string().trim().max(120).nullish(),
});

function generateMemberCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** Public self sign-up for the loyalty program. */
export const loyaltySignup = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SignupInput.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");

    let targetBusinessId: string | null = data.business_id ?? null;
    if (!targetBusinessId && data.business_slug) {
      const { data: biz } = await admin.from("businesses").select("id").eq("slug", data.business_slug).maybeSingle();
      targetBusinessId = biz?.id ?? null;
    }
    if (!targetBusinessId) {
      // Fallback to the first business (single-tenant deployments)
      const { data: anyBiz } = await admin.from("businesses").select("id").order("created_at").limit(1).maybeSingle();
      targetBusinessId = anyBiz?.id ?? null;
    }
    if (!targetBusinessId) throw new Error("No business available for signup");

    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: data.email, password: data.password, email_confirm: true, user_metadata: { full_name: data.name },
    });
    if (authError || !authData.user) {
      const msg = authError?.message ?? "Signup failed";
      throw new Error(msg.includes("already been registered") ? "Este email ya está registrado." : msg);
    }
    const userId = authData.user.id;

    const { data: member, error: memberError } = await admin.from("loyalty_members")
      .insert({ name: data.name, email: data.email, phone: data.phone || "", member_code: generateMemberCode(), user_id: userId, business_id: targetBusinessId })
      .select("id, member_code").single();
    if (memberError) {
      await admin.auth.admin.deleteUser(userId);
      throw new Error(memberError.message);
    }
    await admin.from("user_roles").insert({ user_id: userId, role: "loyalty_member" as never });
    return { member, userId };
  });
