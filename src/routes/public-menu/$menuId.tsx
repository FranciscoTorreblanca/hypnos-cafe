import { createFileRoute } from "@tanstack/react-router";
import PublicMenuPage from "@/pages/PublicMenuPage";

export const Route = createFileRoute("/public-menu/$menuId")({
  component: PublicMenuPage,
});
