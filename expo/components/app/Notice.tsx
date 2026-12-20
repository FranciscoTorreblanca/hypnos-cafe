import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

/** A whole-screen message with what to do next, for the few moments the app cannot go on. */
export function Notice({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 justify-center bg-background px-margin" style={{ paddingBottom: insets.bottom + space.group }}>
      <View className="gap-stack" style={readable}>
        <Text accessibilityRole="header" className="text-[28px] font-bold leading-[34px] tracking-tight">
          {title}
        </Text>
        {body ? <Text className="text-[17px] leading-[22px] text-muted-foreground">{body}</Text> : null}
        {children ? <View className="mt-group gap-item">{children}</View> : null}
      </View>
    </View>
  );
}
