import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import TicketsPage from "@/pages/TicketsPage";

export const Route = createFileRoute("/_app/tickets")({
  component: () => (
    <FeatureGate feature="tickets">
      <TicketsPage />
    </FeatureGate>
  ),
});
