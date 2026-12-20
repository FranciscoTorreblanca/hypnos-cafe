import { useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { SkeletonRows } from "@/components/app/Skeleton";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { listTillSessions } from "@/lib/api.gen";
import { t, whenText } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useLoad } from "@/lib/useLoad";

export default function TillSessionsScreen() {
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const [pulling, setPulling] = useState(false);
  const { data, failed, reload } = useLoad("sessions", async () => (await listTillSessions()).sessions);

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
    <FlatList
      data={data}
      keyExtractor={(session) => session.id}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1, paddingTop: space.inset, paddingBottom: clearance + space.group, ...readable }}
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
      ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
      ListEmptyComponent={<Text className="px-margin text-[17px] leading-[22px] text-muted-foreground">{t("noCuts")}</Text>}
      renderItem={({ item: session }) => {
        const verdict = session.difference === 0 ? t("balanced") : session.difference > 0 ? t("over") : t("missing");
        const result = session.difference === 0 ? verdict : `${verdict} ${money(Math.abs(session.difference))}`;
        const title = t("cutOf", { date: whenText(session.closedAt) });
        const counts = `${t("counted")} ${money(session.counted)} · ${t("expectedCash")} ${money(session.expected)}`;
        const sales = `${t("cashSales")} ${money(session.cashSales)}`;
        const by = session.closedBy ? t("closedBy", { name: session.closedBy }) : "";
        return (
          <View accessible accessibilityLabel={[title, result, counts, sales, by, session.notes].filter(Boolean).join(", ")} className="gap-inline px-margin py-item">
            <View className="flex-row items-baseline gap-item">
              <Text className="flex-1 text-[17px] font-semibold leading-[22px]">{title}</Text>
              <Text className={cn("text-[17px] font-semibold leading-[22px]", session.difference < 0 && "text-destructive")} style={tabular}>
                {result}
              </Text>
            </View>
            <Text className="text-[15px] leading-[20px] text-muted-foreground" style={tabular}>
              {counts}
            </Text>
            <Text className="text-[15px] leading-[20px] text-muted-foreground" style={tabular}>
              {[sales, by].filter(Boolean).join(" · ")}
            </Text>
            {session.notes ? <Text className="text-[15px] leading-[20px]">{session.notes}</Text> : null}
          </View>
        );
      }}
    />
  );
}
