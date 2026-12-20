import { Platform } from "react-native";

import { platformStackOptions } from "@/components/native/stackOptions";
import { useThemeColors } from "@/lib/theme";

/** One look for every stack of the app: the native bar on the screen's own ground. */
export function useStackOptions() {
  const c = useThemeColors();
  return {
    headerShown: true,
    headerShadowVisible: false,
    headerTintColor: c.foreground,
    headerTitleStyle: { color: c.foreground },
    headerLargeTitleStyle: { color: c.foreground },
    headerBackButtonDisplayMode: "minimal" as const,
    headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
    contentStyle: { backgroundColor: c.background },
    ...platformStackOptions,
  };
}
