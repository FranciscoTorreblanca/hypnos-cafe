import { StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { intensity, shortMoney, total, type Day, type Metric } from "@/lib/dashboard";
import { dayText, t, weekdayShort } from "@/lib/i18n";
import { money } from "@/lib/money";
import { tabular } from "@/lib/text";
import { hairline, useThemeColors } from "@/lib/theme";

const HEIGHT = 132;

/**
 * One column per day. The days of the period on screen stand at full strength and the rest step back,
 * and a hairline marks the average, so a strong or weak day is read without a second figure.
 */
export function DayBars({ days, metric, highlighted }: { days: Day[]; metric: Metric; highlighted: Set<string> }) {
  const c = useThemeColors();
  const max = Math.max(...days.map((day) => day[metric]), 0);
  const average = days.length > 0 ? total(days, metric) / days.length : 0;
  const spoken = days.map((day) => `${dayText(day.date)}, ${day[metric] > 0 ? money(day[metric]) : t("noSalesDay")}`).join(". ");
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${t(metric === "sales" ? "salesByDay" : "tipsByDay")}. ${spoken}`} className="px-margin">
      <View className="flex-row gap-stack">
        {days.map((day) => {
          const value = day[metric];
          const strong = highlighted.size === 0 || highlighted.has(day.date);
          return (
            <View key={day.date} className="flex-1 items-center gap-inline">
              <Text className="min-h-[18px] text-[13px] leading-[18px] text-muted-foreground" style={tabular} numberOfLines={1}>
                {value > 0 ? shortMoney(value) : ""}
              </Text>
              <View className="w-full justify-end" style={{ height: HEIGHT }}>
                <View
                  className="w-full rounded-t-md"
                  style={{ height: Math.max(value > 0 ? 4 : 2, intensity(value, max) * HEIGHT), backgroundColor: value > 0 ? c.primary : c.border, opacity: value > 0 && !strong ? 0.28 : 1 }}
                />
              </View>
              <Text className={strong && highlighted.size > 0 ? "text-[13px] font-semibold leading-[18px] text-foreground" : "text-[13px] leading-[18px] text-muted-foreground"} numberOfLines={1}>
                {weekdayShort(day.date)}
              </Text>
            </View>
          );
        })}
        {average > 0 && max > 0 ? (
          <View
            pointerEvents="none"
            style={[styles.average, { bottom: 18 + 4 + (average / max) * HEIGHT, height: hairline, backgroundColor: c.mutedForeground }]}
          />
        ) : null}
      </View>
      {average > 0 ? (
        <Text className="pt-item text-[15px] leading-[20px] text-muted-foreground">{t("avgPerDay", { amount: money(Math.round(average)) })}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ average: { position: "absolute", left: 0, right: 0 } });
