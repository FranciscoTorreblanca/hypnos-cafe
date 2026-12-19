import { createFileRoute } from "@tanstack/react-router";
import LoyaltyLoginPage from "@/pages/LoyaltyLoginPage";

export const Route = createFileRoute("/loyalty-login")({
  component: LoyaltyLoginPage,
});
