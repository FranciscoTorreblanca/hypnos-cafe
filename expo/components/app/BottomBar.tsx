import { LinearGradient } from "expo-linear-gradient";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToastClearance } from "@/lib/toast-clearance";
import { space, useThemeColors } from "@/lib/theme";

/** The screen's actions, resting above the home indicator; the list above fades into the ground before it. */
export function BottomBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const [height, setHeight] = useState(0);
  useToastClearance(Math.max(0, height - insets.bottom));
  return (
    <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <LinearGradient
        pointerEvents="none"
        colors={[`${c.background}00`, c.background]}
        style={{ position: "absolute", left: 0, right: 0, top: -24, height: 24 }}
      />
      <View className="gap-item bg-background px-margin pt-stack" style={{ paddingBottom: insets.bottom + space.item }}>
        {children}
      </View>
    </View>
  );
}
