import { Stack } from "expo-router";
import { Platform, View } from "react-native";

import { platformStackOptions } from "@/components/native/stackOptions";
import { Text } from "@/components/ui/Text";
import { t } from "@/lib/i18n";
import { loadSession, useAppSession } from "@/lib/session";
import { useThemeColors } from "@/lib/theme";

import { ActionButton } from "./ActionButton";
import { Notice } from "./Notice";

/** The app's screens: the working ones for a signed-in person, the sign-in screen for everyone else. */
export function AppStack() {
  const state = useAppSession();
  const c = useThemeColors();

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
    <Stack
      screenOptions={{
        headerShown: true,
        headerShadowVisible: false,
        headerTintColor: c.foreground,
        headerBackButtonDisplayMode: "minimal",
        headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
        contentStyle: { backgroundColor: c.background },
        ...platformStackOptions,
      }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="index" options={{ title: t("tables"), headerLargeTitleEnabled: true }} />
        <Stack.Screen name="account" options={{ title: t("account") }} />
        <Stack.Screen name="new-table" options={{ title: t("newTable") }} />
        <Stack.Screen name="order/[table]" options={{ title: "" }} />
        <Stack.Screen name="order/add" options={{ title: t("addProducts") }} />
        <Stack.Screen name="order/pay" options={{ title: t("charge") }} />
        <Stack.Screen name="order/split" options={{ title: t("split") }} />
        <Stack.Screen name="order/cancel" options={{ title: t("cancelOrder") }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
