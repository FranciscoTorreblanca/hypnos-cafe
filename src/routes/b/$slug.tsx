import { createFileRoute } from "@tanstack/react-router";
import BusinessEntry from "@/pages/BusinessEntry";

export const Route = createFileRoute("/b/$slug")({
  component: BusinessEntry,
});
