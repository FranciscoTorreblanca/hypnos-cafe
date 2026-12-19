import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import LoyaltyScanPage from "@/pages/LoyaltyScanPage";

export const Route = createFileRoute("/_app/loyalty-scan")({
  component: () => (
    <FeatureGate feature="loyalty">
      <LoyaltyScanPage />
    </FeatureGate>
  ),
});
