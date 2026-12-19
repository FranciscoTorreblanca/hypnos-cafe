import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import CostCalculatorPage from "@/pages/CostCalculatorPage";

export const Route = createFileRoute("/_app/cost-calculator")({
  component: () => (
    <FeatureGate feature="cost_calculator">
      <CostCalculatorPage />
    </FeatureGate>
  ),
});
