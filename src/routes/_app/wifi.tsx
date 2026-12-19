import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import WifiPage from "@/pages/WifiPage";

export const Route = createFileRoute("/_app/wifi")({
  component: () => (
    <FeatureGate feature="wifi">
      <WifiPage />
    </FeatureGate>
  ),
});
