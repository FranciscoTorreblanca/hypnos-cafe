import { createFileRoute } from "@tanstack/react-router";
import BusinessesPage from "@/pages/backoffice/BusinessesPage";

export const Route = createFileRoute("/backoffice/businesses/")({
  component: BusinessesPage,
});
