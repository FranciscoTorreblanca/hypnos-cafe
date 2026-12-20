import { Stack } from "expo-router";

import { useStackOptions } from "@/components/app/stackOptions";
import { t } from "@/lib/i18n";

export default function Layout() {
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ title: t("till"), headerLargeTitleEnabled: true }} />
      <Stack.Screen name="sessions" options={{ title: t("pastCuts") }} />
    </Stack>
  );
}
