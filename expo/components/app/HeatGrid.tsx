import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { HEAT_TINTS, heatStep, weeks, type Day } from "@/lib/dashboard";
import { tick } from "@/lib/haptics";
import { dayNumber, dayText, t, weekdayShort } from "@/lib/i18n";
import { money } from "@/lib/money";
import { tabular } from "@/lib/text";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

/**
 * Four weeks of sales, one cell per day and one column per weekday, today last: the darker the cell, the better the day.
 * Tapping a cell names the day, its sales and its events beneath the grid.
 */
export function HeatGrid({ days }: { days: Day[] }) {
  const c = useThemeColors();
  const rows = weeks(days);
  const max = Math.max(...days.map((day) => day.sales), 0);
  const today = days.at(-1)?.date ?? "";
  const [picked, setPicked] = useState<string | null>(null);
  const selected = days.find((day) => day.date === (picked ?? today)) ?? null;
  const header = rows.at(-1) ?? [];
  const hasEvents = days.some((day) => day.events.length > 0);

  return (
    <View className="gap-inline px-margin">
      <View className="flex-row gap-inline" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {header.map((day) => (
          <Text key={day.date} className={cn("flex-1 text-center text-[13px] leading-[18px]", day.date === today ? "font-semibold text-foreground" : "text-muted-foreground")} numberOfLines={1}>
            {weekdayShort(day.date)}
          </Text>
        ))}
      </View>
      {rows.map((row) => (
        <View key={row[0]?.date ?? "week"} className="flex-row gap-inline">
          {row.map((day) => {
            const step = heatStep(day.sales, max);
            const isSelected = selected?.date === day.date;
            const spoken = [dayText(day.date), day.sales > 0 ? money(day.sales) : t("noSalesDay"), ...day.events].join(", ");
            return (
              <Pressable
                key={day.date}
                accessibilityRole="button"
                accessibilityLabel={spoken}
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  tick();
                  setPicked(day.date);
                }}
                className={cn("min-h-[44px] flex-1 overflow-hidden rounded-lg bg-secondary active:opacity-80", isSelected && "border-2 border-foreground")}
              >
                {step > 0 ? <View style={[StyleSheet.absoluteFill, { backgroundColor: c.primary, opacity: HEAT_TINTS[step - 1] ?? 1 }]} /> : null}
                <Text className={cn("absolute bottom-1 left-1.5 text-[13px] leading-[18px]", step >= 4 ? "text-primary-foreground" : step > 0 ? "text-foreground" : "text-muted-foreground")} style={tabular}>
                  {dayNumber(day.date)}
                </Text>
                {day.events.length > 0 ? <View className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-hairline border-background bg-amber-500 dark:bg-amber-400" /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}

      {selected ? (
        <View accessibilityLiveRegion="polite" className="flex-row items-baseline gap-item pt-item">
          <View className="flex-1 gap-inline">
            <Text className="text-[17px] leading-[22px]">{dayText(selected.date)}</Text>
            {selected.events.length > 0 ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{selected.events.join(" · ")}</Text> : null}
          </View>
          <Text className="text-[17px] font-semibold leading-[22px]" style={tabular}>
            {selected.sales > 0 ? money(selected.sales) : t("noSalesDay")}
          </Text>
        </View>
      ) : null}

      <View className="flex-row items-center gap-stack pt-stack" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("heatLess")}</Text>
        {HEAT_TINTS.map((step) => (
          <View key={step} className="h-3 w-3 overflow-hidden rounded-sm bg-secondary">
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.primary, opacity: step }]} />
          </View>
        ))}
        <Text className="flex-1 text-[13px] leading-[18px] text-muted-foreground">{t("heatMore")}</Text>
        {hasEvents ? (
          <>
            <View className="h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400" />
            <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("eventDay")}</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}
