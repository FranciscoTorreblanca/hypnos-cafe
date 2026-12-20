import { Stack } from "expo-router";
import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { t } from "@/lib/i18n";
import { loadSession, useAppSession } from "@/lib/session";

import { ActionButton } from "./ActionButton";
import { Notice } from "./Notice";
import { useStackOptions } from "./stackOptions";

/** The app's screens: the working ones for a signed-in person, the sign-in screen for everyone else. */
export function AppStack() {
  const state = useAppSession();
  const options = useStackOptions();

  if (state.status === "loading") {
    // The brand holds the screen for the moment the saved session takes to come back.
    return (
      <View className="flex-1 items-center justify-center bg-primary">
        <Text className="text-[40px] font-bold leading-[48px] tracking-tighter text-primary-foreground">Hypnos</Text>
      </View>
    );
  }
  if (state.status === "error") {
    return (
      <Notice title={t("loadFailed")} body={t("errNetwork")}>
        <ActionButton label={t("retry")} onPress={() => void loadSession()} />
      </Notice>
    );
  }

  const signedIn = state.status === "ready";
  return (
    <Stack screenOptions={options}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="new-table" options={{ title: t("newTable") }} />
        <Stack.Screen name="order/[table]" options={{ title: "" }} />
        <Stack.Screen name="order/add" options={{ title: t("addProducts") }} />
        <Stack.Screen name="order/pay" options={{ title: t("charge") }} />
        <Stack.Screen name="order/split" options={{ title: t("split") }} />
        <Stack.Screen name="order/discount" options={{ title: t("discount") }} />
        <Stack.Screen name="order/cancel" options={{ title: t("cancelOrder") }} />
        <Stack.Screen name="reorder-tables" options={{ title: t("reorderTables") }} />
        <Stack.Screen name="delivery/index" options={{ title: t("deliveryOrders") }} />
        <Stack.Screen name="delivery/new" options={{ title: t("newDelivery") }} />
        <Stack.Screen name="delivery/[id]" options={{ title: t("delivery") }} />
        <Stack.Screen name="delivery/cancel" options={{ title: t("cancelOrder") }} />
        <Stack.Screen name="till-move" options={{ title: t("addMovement") }} />
        <Stack.Screen name="till-open" options={{ title: t("openTill") }} />
        <Stack.Screen name="till-close" options={{ title: t("closeTill") }} />
        <Stack.Screen name="budget-expense" options={{ title: t("addExpense") }} />
        <Stack.Screen name="budget-transfer" options={{ title: t("transferTitle") }} />
        <Stack.Screen name="budget-adjust" options={{ title: t("adjustBalance") }} />
        <Stack.Screen name="budget-fixed" options={{ title: t("newFixed") }} />
        <Stack.Screen name="budget-debt" options={{ title: t("newDebt") }} />
        <Stack.Screen name="budget-debt-pay" options={{ title: t("payDebt") }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="forgot-password" options={{ title: t("resetTitle") }} />
      </Stack.Protected>
    </Stack>
  );
}
