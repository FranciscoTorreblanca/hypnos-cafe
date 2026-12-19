import { createFileRoute } from "@tanstack/react-router";
import ItemHistoryPage from "@/pages/ItemHistoryPage";

export const Route = createFileRoute("/_app/item-history")({
  component: ItemHistoryPage,
});
