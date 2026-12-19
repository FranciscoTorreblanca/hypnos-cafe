import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ENUM_ROLES = new Set(["admin", "waiter", "billing", "kitchen"]);

const Input = z.object({
  action: z.enum(["invite", "reset_password", "update_roles"]).default("invite"),
  email: z.string().trim().email().max(255).optional(),
  full_name: z.string().trim().min(1).max(200).optional(),
  role: z.string().max(50).optional(),
  roles: z.array(z.string().min(1).max(50)).max(20).optional(),
  business_id: z.string().uuid().nullish(),
  user_id: z.string().uuid().optional(),
});

const redirectUrl = () => `${getRequestHeader("origin") || process.env["SITE_URL"] || ""}/reset-password`;

/** Invite a user, replace their roles in a business, or send a password reset. Admins only. */
export const manageUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data: body, context }) => {
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
    const callerId = context.userId;

    const { data: isAdmin } = await context.supabase.rpc("is_admin");
    const { data: isSuper } = await context.supabase.rpc("is_super_admin");
    let isBusinessAdmin = false;
    if (!isAdmin && !isSuper && body.business_id) {
      const { data: m } = await admin.from("business_members").select("role")
        .eq("user_id", callerId).eq("business_id", body.business_id);
      isBusinessAdmin = (m ?? []).some((r) => r.role === "business_admin" || r.role === "admin");
    }
    if (!isAdmin && !isSuper && !isBusinessAdmin) throw new Error("Not authorized");

    if (body.action === "reset_password") {
      if (!body.email) throw new Error("Email is required");
      const { error } = await admin.auth.resetPasswordForEmail(body.email, { redirectTo: redirectUrl() });
      if (error) throw new Error(error.message);
      return { success: true };
    }

    const syncEnumRoles = async (userId: string, roles: string[]) => {
      // Additive only: global roles may apply to other businesses.
      for (const r of roles) {
        if (!ENUM_ROLES.has(r)) continue;
        await admin.from("user_roles").insert({ user_id: userId, role: r as never });
      }
    };

    if (body.action === "update_roles") {
      const nextRoles = Array.from(new Set((body.roles ?? []).filter(Boolean)));
      if (!body.user_id || !body.business_id) throw new Error("Missing user_id or business_id");
      const { error: delErr } = await admin.from("business_members").delete()
        .eq("user_id", body.user_id).eq("business_id", body.business_id);
      if (delErr) throw new Error(delErr.message);
      if (nextRoles.length > 0) {
        const { error: insErr } = await admin.from("business_members").insert(nextRoles.map((r, idx) => ({
          user_id: body.user_id!, business_id: body.business_id!, role: r, is_default: idx === 0,
        })));
        if (insErr) throw new Error(insErr.message);
      }
      await syncEnumRoles(body.user_id, nextRoles);
      return { success: true };
    }

    // Invite / add user to business (multi-role)
    const roles = Array.from(new Set((body.roles?.length ? body.roles : body.role ? [body.role] : []).filter(Boolean)));
    if (!body.email || !body.full_name || roles.length === 0) throw new Error("Missing fields");

    let targetBusinessId: string | null = body.business_id ?? null;
    if (!targetBusinessId) {
      const { data: myBiz } = await admin.from("business_members").select("business_id, is_default")
        .eq("user_id", callerId).order("is_default", { ascending: false }).limit(1).maybeSingle();
      targetBusinessId = myBiz?.business_id ?? null;
    }
    if (!targetBusinessId) throw new Error("No business context available");

    const { data: biz } = await admin.from("businesses").select("name").eq("id", targetBusinessId).maybeSingle();

    let userId: string;
    let isNewUser = false;
    const { data: existingProfile } = await admin.from("profiles").select("id")
      .eq("email", body.email.toLowerCase()).maybeSingle();
    if (existingProfile) {
      userId = existingProfile.id;
    } else {
      const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(body.email, {
        data: { full_name: body.full_name }, redirectTo: redirectUrl(),
      });
      if (inviteError || !invited.user) throw new Error(inviteError?.message ?? "Invite failed");
      userId = invited.user.id;
      isNewUser = true;
    }

    const { data: existingMembers } = await admin.from("business_members").select("role")
      .eq("user_id", userId).eq("business_id", targetBusinessId);
    const existingRoles = new Set((existingMembers ?? []).map((m) => m.role));

    await syncEnumRoles(userId, roles);

    const toInsert = roles.filter((r) => !existingRoles.has(r)).map((r, idx) => ({
      user_id: userId, business_id: targetBusinessId!, role: r, is_default: isNewUser && idx === 0,
    }));
    if (toInsert.length > 0) {
      const { error: memErr } = await admin.from("business_members").insert(toInsert);
      if (memErr) throw new Error(memErr.message);
    } else if (!isNewUser) {
      throw new Error("This user already has all selected roles in this business");
    }

    return { id: userId, existing: !isNewUser, invited: isNewUser, business_name: biz?.name || "your business" };
  });
