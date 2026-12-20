import { Stack } from "expo-router";

import { useStackOptions } from "@/components/app/stackOptions";
import { t } from "@/lib/i18n";

export default function Layout() {
  const options = useStackOptions();
  return (
    <Stack screenOptions={options}>
      <Stack.Screen name="index" options={{ title: t("more"), headerLargeTitleEnabled: true }} />
      <Stack.Screen name="kitchen" options={{ title: t("kitchen") }} />
      <Stack.Screen name="till" options={{ title: t("till") }} />
      <Stack.Screen name="till-sessions" options={{ title: t("pastCuts") }} />
      <Stack.Screen name="budget" options={{ title: t("budget") }} />
      <Stack.Screen name="budget-expenses" options={{ title: t("expenses") }} />
      <Stack.Screen name="budget-debts" options={{ title: t("debts") }} />
      <Stack.Screen name="history" options={{ title: t("history") }} />
      <Stack.Screen name="history-order" options={{ title: t("order") }} />
      <Stack.Screen name="schedule" options={{ title: t("schedule") }} />
    </Stack>
  );
}
