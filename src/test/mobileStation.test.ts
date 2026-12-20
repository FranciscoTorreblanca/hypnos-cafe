import { describe, expect, it } from "vitest";

import { canAccessTill, canManageTill, canMoveKitchenItem, clampDiscount, kitchenPace, tillCategoryId, tillMovementProblem, tillSigned } from "@/lib/mobileStation";

describe("phone kitchen rules", () => {
  it("warns near the cooking limit and marks a dish late once it passes it", () => {
    expect(kitchenPace(30, 300, 60)).toBe("on_time");
    expect(kitchenPace(240, 300, 60)).toBe("near_limit");
    expect(kitchenPace(300, 300, 60)).toBe("late");
  });

  it("does not time a dish without a cooking time", () => {
    expect(kitchenPace(9999, null)).toBe("untimed");
    expect(kitchenPace(9999, 0)).toBe("untimed");
  });

  it("moves dishes forward only", () => {
    expect(canMoveKitchenItem("pending", "in_progress")).toBe(true);
    expect(canMoveKitchenItem("pending", "ready")).toBe(true);
    expect(canMoveKitchenItem("in_progress", "ready")).toBe(true);
    expect(canMoveKitchenItem("ready", "in_progress")).toBe(false);
    expect(canMoveKitchenItem("served", "ready")).toBe(false);
  });
});

describe("phone till rules", () => {
  it("keeps till reports private to admins and business billing staff", () => {
    expect(canAccessTill(false, false)).toBe(false);
    expect(canAccessTill(true, false)).toBe(true);
    expect(canAccessTill(false, true)).toBe(true);
  });

  it("prevents disabled cash closing from opening a shift but allows closing an existing one", () => {
    expect(canManageTill(false, false)).toBe(false);
    expect(canManageTill(true, false)).toBe(true);
    expect(canManageTill(false, true)).toBe(true);
  });

  it("uses categories only for cash out, never for deposits", () => {
    expect(tillCategoryId("out", "ingredients")).toBe("ingredients");
    expect(tillCategoryId("in", "ingredients")).toBeNull();
    expect(tillCategoryId("out")).toBeNull();
  });

  it("lets only admins move cash by hand, with an amount and a note", () => {
    expect(tillMovementProblem({ isAdmin: false, amount: 100, note: "Cambio" })).toBe("forbidden");
    expect(tillMovementProblem({ isAdmin: true, amount: 0, note: "Cambio" })).toBe("amount");
    expect(tillMovementProblem({ isAdmin: true, amount: 100, note: "  " })).toBe("note");
    expect(tillMovementProblem({ isAdmin: true, amount: 100, note: "Cambio" })).toBeNull();
  });

  it("counts withdrawals against the till and everything else for it", () => {
    expect(tillSigned("adjustment_out", 50)).toBe(-50);
    expect(tillSigned("adjustment_in", 50)).toBe(50);
    expect(tillSigned("payment", 120)).toBe(120);
  });

  it("keeps a general discount between 0 and 100 percent", () => {
    expect(clampDiscount(-5)).toBe(0);
    expect(clampDiscount(15)).toBe(15);
    expect(clampDiscount(140)).toBe(100);
  });
});
