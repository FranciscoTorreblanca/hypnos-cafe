import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import LoyaltyAdminPage from "@/pages/LoyaltyAdminPage";

export const Route = createFileRoute("/_app/loyalty-admin")({
  component: () => (
    <FeatureGate feature="loyalty">
      <LoyaltyAdminPage />
    </FeatureGate>
  ),
});
