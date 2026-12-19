import { createFileRoute } from "@tanstack/react-router";
import LoyaltyMemberPage from "@/pages/LoyaltyMemberPage";

export const Route = createFileRoute("/loyalty/$memberCode")({
  component: LoyaltyMemberPage,
});
