import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import BudgetPage from "@/pages/BudgetPage";

export const Route = createFileRoute("/_app/budget")({
  component: () => (
    <FeatureGate feature="budget">
      <BudgetPage />
    </FeatureGate>
  ),
});
