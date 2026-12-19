import { createFileRoute } from "@tanstack/react-router";
import TimeClockPage from "@/pages/TimeClockPage";

export const Route = createFileRoute("/_app/time-clock")({
  component: TimeClockPage,
});
