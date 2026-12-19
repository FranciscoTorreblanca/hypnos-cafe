import { createFileRoute } from "@tanstack/react-router";
import MenuPage from "@/pages/MenuPage";

export const Route = createFileRoute("/_app/menu")({
  component: MenuPage,
});
