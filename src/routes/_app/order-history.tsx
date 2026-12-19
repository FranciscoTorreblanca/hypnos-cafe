import { createFileRoute } from "@tanstack/react-router";
import OrderHistoryPage from "@/pages/OrderHistoryPage";

export const Route = createFileRoute("/_app/order-history")({
  component: OrderHistoryPage,
});
