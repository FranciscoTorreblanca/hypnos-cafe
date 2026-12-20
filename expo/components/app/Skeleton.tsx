import { View } from "react-native";

import { t } from "@/lib/i18n";

/** Rows in the shape of a list that is still arriving. */
export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    <View className="px-margin" accessible accessibilityRole="progressbar" accessibilityLabel={t("loading")}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} className="min-h-[64px] flex-row items-center justify-between gap-inset">
          <View className="flex-1 gap-stack">
            <View className="h-[16px] rounded-full bg-muted" style={{ width: `${55 - (i % 3) * 12}%` }} />
            <View className="h-[12px] rounded-full bg-muted" style={{ width: `${32 + (i % 2) * 10}%` }} />
          </View>
          <View className="h-[16px] w-[56px] rounded-full bg-muted" />
        </View>
      ))}
    </View>
  );
}
