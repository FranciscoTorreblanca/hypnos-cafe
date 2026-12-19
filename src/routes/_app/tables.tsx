import { createFileRoute } from "@tanstack/react-router";
import TablesPage from "@/pages/TablesPage";

export const Route = createFileRoute("/_app/tables")({
  component: TablesPage,
});
