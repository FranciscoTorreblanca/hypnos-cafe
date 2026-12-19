import { createFileRoute } from "@tanstack/react-router";
import LoyaltyPublicPage from "@/pages/LoyaltyPublicPage";

export const Route = createFileRoute("/loyalty/")({
  component: LoyaltyPublicPage,
});
