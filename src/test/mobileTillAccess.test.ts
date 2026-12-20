import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import type { Database } from "@/integrations/supabase/types";
import type { ApiCaller } from "@/lib/mobileApi.server";
import { cashClosingEnabled, loadTill, requireTillAccess } from "@/lib/mobileStation.server";

const caller: ApiCaller = { userId: "staff", businessId: "business", roles: ["waiter"], isAdmin: false };

describe("phone till server access", () => {
  it("refuses a waiter before fetching balances or transactions", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    const from = vi.fn();
    const db = { rpc, from } as unknown as SupabaseClient<Database>;
    await expect(loadTill(db, caller)).rejects.toMatchObject({ status: 403 });
    expect(from).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("has_business_role", { _user_id: "staff", _business_id: "business", _role: "billing" });
  });

  it("allows business billing staff and administrators", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    const db = { rpc } as unknown as SupabaseClient<Database>;
    await expect(requireTillAccess(db, caller)).resolves.toBeUndefined();
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(requireTillAccess(db, { ...caller, isAdmin: true })).resolves.toBeUndefined();
  });

  it("reads the active business flag and keeps absent or disabled cash closing off", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { cash_closing: false }, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ select });
    const db = { from } as unknown as SupabaseClient<Database>;
    expect(await cashClosingEnabled(db, caller)).toBe(false);
    expect(eq).toHaveBeenCalledWith("business_id", "business");
    maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await cashClosingEnabled(db, caller)).toBe(false);
    maybeSingle.mockResolvedValue({ data: { cash_closing: true }, error: null });
    expect(await cashClosingEnabled(db, caller)).toBe(true);
  });
});