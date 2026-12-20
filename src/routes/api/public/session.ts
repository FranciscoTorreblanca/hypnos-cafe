import { createFileRoute } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";
import { SessionSchema } from "@/lib/api-schemas/orders";
import { apiError, apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { featureOn } from "@/lib/mobileDashboard";
import { canAccessTill } from "@/lib/mobileStation";

async function readSession(supabase: SupabaseClient<Database>, userId: string) {
  const [profileRes, roleRes, memberRes] = await Promise.all([
    supabase.from("profiles").select("email, full_name, active_business_id").eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
    supabase.from("business_members").select("business_id, role, businesses:business_id(id, name)").eq("user_id", userId),
  ]);
  if (profileRes.error) throw profileRes.error;
  if (roleRes.error) throw roleRes.error;
  if (memberRes.error) throw memberRes.error;
  const roles = (roleRes.data ?? []).map((r) => String(r.role));
  const isSuper = roles.includes("super_admin");

  let businesses: { id: string; name: string }[];
  if (isSuper) {
    const { data, error } = await supabase.from("businesses").select("id, name").order("name");
    if (error) throw error;
    businesses = data ?? [];
  } else {
    const byId = new Map<string, { id: string; name: string }>();
    for (const row of memberRes.data ?? []) {
      const b = row.businesses as unknown as { id: string; name: string } | null;
      if (b) byId.set(b.id, { id: b.id, name: b.name });
    }
    businesses = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  // The active business is shared with the web app: keep it when valid, otherwise pick the first.
  let currentBusinessId = profileRes.data?.active_business_id ?? null;
  if (!businesses.some((b) => b.id === currentBusinessId)) {
    currentBusinessId = businesses[0]?.id ?? null;
    if (currentBusinessId) {
      const { error } = await supabase.rpc("set_active_business", { _business_id: currentBusinessId });
      if (error) throw error;
    }
  }

  const businessRoles = (memberRes.data ?? []).filter((r) => r.business_id === currentBusinessId).map((r) => r.role);
  const isAdmin = roles.includes("admin") || isSuper || businessRoles.includes("business_admin") || businessRoles.includes("admin");
  const isStaff = isSuper || businesses.length > 0 || roles.some((r) => r !== "loyalty_member");

  let attendanceRequired = false;
  let features = { wifi: false, kitchen: false, delivery: false };
  let canUseTill = false;
  if (currentBusinessId) {
    const [featureRes, billingRes] = await Promise.all([
      supabase.from("business_features").select("time_attendance, wifi, kitchen, delivery").eq("business_id", currentBusinessId).maybeSingle(),
      supabase.rpc("has_business_role", { _user_id: userId, _business_id: currentBusinessId, _role: "billing" }),
    ]);
    if (featureRes.error) throw featureRes.error;
    if (billingRes.error) throw billingRes.error;
    features = { wifi: featureOn(featureRes.data, "wifi"), kitchen: featureOn(featureRes.data, "kitchen"), delivery: featureRes.data?.delivery === true };
    canUseTill = canAccessTill(isAdmin, Boolean(billingRes.data));
    if (!isAdmin && featureRes.data?.time_attendance) {
      const { data: open, error: openError } = await supabase.rpc("has_open_attendance_session");
      if (openError) throw openError;
      attendanceRequired = !open;
    }
  }

  return {
    userId,
    email: profileRes.data?.email ?? "",
    fullName: profileRes.data?.full_name ?? "",
    isAdmin,
    isStaff,
    businesses,
    currentBusinessId,
    attendanceRequired,
    features,
    canUseTill,
  };
}

export const Route = createFileRoute("/api/public/session")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getSession",
        output: SessionSchema,
        handler: ({ supabase, userId }) => readSession(supabase, userId),
      }),
      apiPost({
        name: "switchBusiness",
        input: z.object({ businessId: z.uuid() }),
        output: SessionSchema,
        handler: async ({ input, supabase, userId }) => {
          const { error } = await supabase.rpc("set_active_business", { _business_id: input.businessId });
          if (error) throw apiError(403, "Not a member of this business");
          return readSession(supabase, userId);
        },
      }),
    ),
  },
});
