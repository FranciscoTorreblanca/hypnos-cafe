import { createFileRoute } from "@tanstack/react-router";
import CheckInPage from "@/pages/CheckInPage";

export const Route = createFileRoute("/_app/check-in")({
  component: CheckInPage,
});
