import { createFileRoute } from "@tanstack/react-router";
import { BackofficeRoute } from "@/components/BackofficeRoute";
import BackofficeLayout from "@/pages/backoffice/BackofficeLayout";

// Layout for every /backoffice route: super-admin guard plus the back-office shell.
export const Route = createFileRoute("/backoffice")({
  component: () => (
    <BackofficeRoute>
      <BackofficeLayout />
    </BackofficeRoute>
  ),
});
