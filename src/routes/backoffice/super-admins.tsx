import { createFileRoute } from "@tanstack/react-router";
import SuperAdminsPage from "@/pages/backoffice/SuperAdminsPage";

export const Route = createFileRoute("/backoffice/super-admins")({
  component: SuperAdminsPage,
});
