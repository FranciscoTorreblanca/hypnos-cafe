import { useState } from "react";
import { RefreshControl, SectionList, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { SkeletonRows } from "@/components/app/Skeleton";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { getSchedule } from "@/lib/api.gen";
import { dayText, t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { isoDay } from "@/lib/periods";
import type { ScheduleDay } from "@/lib/reports";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useLoad } from "@/lib/useLoad";

type Shift = ScheduleDay["shifts"][number];

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function hoursText(day: ScheduleDay): string {
  return day.closed ? t("closedDay") : t("openHours", { open: day.open, close: day.close });
}

function ShiftRow({ shift }: { shift: Shift }) {
  const facts = [shift.opens ? t("opensDay") : null, shift.closes ? t("closesDay") : null, shift.exception ? t("oneOff") : null, shift.notes || null].filter(Boolean).join(", ");
  const who = shift.mine ? `${t("you")} · ${shift.name}` : shift.name;
  const hours = `${shift.start} – ${shift.end}`;
  return (
    <View accessible accessibilityLabel={[who, hours, facts].filter(Boolean).join(", ")} className="min-h-[52px] flex-row items-center gap-item px-margin py-stack">
      <View className="flex-1 gap-inline">
        <Text className={cn("text-[17px] leading-[22px]", shift.mine && "font-semibold")}>{who}</Text>
        {facts ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{capital(facts)}</Text> : null}
      </View>
      <Text className={cn("text-[17px] leading-[22px]", shift.mine && "font-semibold")} style={tabular}>
        {hours}
      </Text>
    </View>
  );
}

export default function ScheduleScreen() {
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const [pulling, setPulling] = useState(false);
  const today = isoDay(new Date());
  const { data, failed, reload } = useLoad(today, () => getSchedule({ from: today, days: 7 }));

  if (data === null) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: space.inset }}>
        {failed ? (
          <View className="gap-item px-margin">
            <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("loadFailed")}</Text>
            <ActionButton label={t("retry")} onPress={() => void reload()} />
          </View>
        ) : (
          <SkeletonRows />
        )}
      </View>
    );
  }

  return (
    <SectionList
      sections={data.days.map((day) => ({ day, data: day.shifts }))}
      keyExtractor={(shift) => shift.id}
      stickySectionHeadersEnabled={false}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingBottom: clearance + space.group, ...readable }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={c.mutedForeground}
          onRefresh={() => {
            setPulling(true);
            void reload().finally(() => setPulling(false));
          }}
        />
      }
      ListHeaderComponent={
        data.linked ? undefined : <Text className="px-margin pt-inset text-[15px] leading-[20px] text-muted-foreground">{t("notLinked")}</Text>
      }
      renderSectionHeader={({ section }) => {
        const title = section.day.date === today ? `${t("today")}, ${dayText(section.day.date)}` : capital(dayText(section.day.date));
        return (
          <View accessible accessibilityRole="header" accessibilityLabel={`${title}, ${hoursText(section.day)}`} className="gap-inline px-margin pb-stack pt-group">
            <Text className="text-[20px] font-semibold leading-[25px]">{title}</Text>
            <Text className="text-[15px] leading-[20px] text-muted-foreground">{hoursText(section.day)}</Text>
          </View>
        );
      }}
      renderSectionFooter={({ section }) =>
        section.data.length === 0 ? <Text className="px-margin text-[17px] leading-[22px] text-muted-foreground">{t("noShifts")}</Text> : null
      }
      renderItem={({ item }) => <ShiftRow shift={item} />}
    />
  );
}
