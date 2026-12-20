import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { tabular } from "@/lib/text";
import { cn } from "@/lib/utils";

/** A label and its amount on one line; VoiceOver reads them together. */
export function Line({ label, value, strong, detail }: { label: string; value: string; strong?: boolean; detail?: string }) {
  return (
    <View accessible accessibilityLabel={[label, detail, value].filter(Boolean).join(", ")} className="min-h-[44px] flex-row items-center gap-item px-margin py-stack">
      <View className="flex-1 gap-inline">
        <Text className={cn("text-[17px] leading-[22px]", strong && "font-semibold")}>{label}</Text>
        {detail ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{detail}</Text> : null}
      </View>
      <Text className={cn("text-[17px] leading-[22px]", strong && "font-semibold")} style={tabular}>
        {value}
      </Text>
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="px-margin pb-stack pt-group text-[15px] font-semibold leading-[20px] text-muted-foreground">
      {children}
    </Text>
  );
}
