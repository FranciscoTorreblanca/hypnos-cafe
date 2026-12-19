import { createMiddleware } from "@tanstack/react-start";

// Sends the signed-in user's access token with every server-function call, so
// server functions can verify the caller (requireSupabaseAuth) or read it themselves.
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return next(token ? { headers: { Authorization: `Bearer ${token}` } } : {});
});
