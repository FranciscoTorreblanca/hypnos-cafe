import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import StockPage from "@/pages/StockPage";

export const Route = createFileRoute("/_app/stock")({
  component: () => (
    <FeatureGate feature="stock">
      <StockPage />
    </FeatureGate>
  ),
});
