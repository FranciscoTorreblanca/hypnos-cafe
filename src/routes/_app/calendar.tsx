import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import CalendarPage from "@/pages/CalendarPage";

export const Route = createFileRoute("/_app/calendar")({
  component: () => (
    <FeatureGate feature="calendar">
      <CalendarPage />
    </FeatureGate>
  ),
});
