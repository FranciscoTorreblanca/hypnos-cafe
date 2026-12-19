import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import KitchenPage from "@/pages/KitchenPage";

export const Route = createFileRoute("/_app/kitchen")({
  component: () => (
    <FeatureGate feature="kitchen">
      <KitchenPage />
    </FeatureGate>
  ),
});
