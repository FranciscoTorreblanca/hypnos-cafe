import { createFileRoute } from "@tanstack/react-router";
import { Navigate } from "@/lib/router-compat";

export const Route = createFileRoute("/backoffice/")({
  component: () => <Navigate to="/backoffice/businesses" replace />,
});
