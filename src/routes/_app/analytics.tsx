import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import AnalyticsPage from "@/pages/AnalyticsPage";

export const Route = createFileRoute("/_app/analytics")({
  component: () => (
    <FeatureGate feature="analytics">
      <AnalyticsPage />
    </FeatureGate>
  ),
});
