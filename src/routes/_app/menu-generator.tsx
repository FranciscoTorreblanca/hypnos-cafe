import { createFileRoute } from "@tanstack/react-router";
import { FeatureGate } from "@/components/FeatureGate";
import MenuGeneratorPage from "@/pages/MenuGeneratorPage";

export const Route = createFileRoute("/_app/menu-generator")({
  component: () => (
    <FeatureGate feature="menu_generator">
      <MenuGeneratorPage />
    </FeatureGate>
  ),
});
