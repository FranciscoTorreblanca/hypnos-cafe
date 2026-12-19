import { createFileRoute } from "@tanstack/react-router";
import BusinessDetailPage from "@/pages/backoffice/BusinessDetailPage";

export const Route = createFileRoute("/backoffice/businesses/$id")({
  component: BusinessDetailPage,
});
