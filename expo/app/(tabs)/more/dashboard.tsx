import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { Line, SectionTitle } from "@/components/app/Line";
import { PeriodChips } from "@/components/app/PeriodChips";
import { SkeletonRows } from "@/components/app/Skeleton";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { getSalesSummary } from "@/lib/api.gen";
import { countCharges, pick, t, type TextKey } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { periodRange, type Period } from "@/lib/periods";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/useLoad";

const PERIODS: Period[] = ["today", "yesterday", "last7", "thisMonth"];
const METHOD: Record<string, TextKey> = { cash: "cash", card: "card", transfer: "transfer", delivery: "delivery" };

export default function DashboardScreen() {
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const [period, setPeriod] = useState<Period>("today");
  const [pulling, setPulling] = useState(false);
  const { data, failed, reload } = useLoad(period, () => getSalesSummary(periodRange(period, new Date())));

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: space.inset, paddingBottom: clearance + space.group, ...readable }}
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
    >
      <PeriodChips options={PERIODS} value={period} onChange={setPeriod} />
      {data === null ? (
        failed ? (
          <View className="gap-item px-margin pt-group">
            <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("loadFailed")}</Text>
            <ActionButton label={t("retry")} onPress={() => void reload()} />
          </View>
        ) : (
          <View className="pt-group">
            <SkeletonRows />
          </View>
        )
      ) : (
        <>
          <View accessible accessibilityLabel={`${t("sales")} ${money(data.grossSales)}, ${countCharges(data.payments)}`} className="gap-inline px-margin pt-group">
            <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("sales")}</Text>
            <Text className="text-[56px] font-bold leading-[66px] tracking-tighter" style={tabular} adjustsFontSizeToFit numberOfLines={1}>
              {money(data.grossSales)}
            </Text>
            <Text className="text-[15px] leading-[20px] text-muted-foreground">
              {data.payments === 0 ? t("noSales") : countCharges(data.payments)}
            </Text>
          </View>
          <View className="pt-inset">
            <Line label={t("netRevenue")} detail={t("netHint")} value={money(data.netRevenue)} strong />
            <Line label={t("tip")} value={money(data.tips)} />
            <Line label={t("avgTicket")} value={money(data.averageTicket)} />
            <Line label={t("ordersCount")} value={String(data.orders)} />
            <Line label={t("itemsSold")} value={String(data.itemsSold)} />
          </View>
          {data.methods.length > 0 ? (
            <>
              <SectionTitle>{t("byMethod")}</SectionTitle>
              {data.methods.map((m) => {
                const key = METHOD[m.method];
                return <Line key={m.method} label={key ? t(key) : m.method} detail={countCharges(m.count)} value={money(m.gross)} />;
              })}
            </>
          ) : null}
          {data.topItems.length > 0 ? (
            <>
              <SectionTitle>{t("topProducts")}</SectionTitle>
              {data.topItems.map((item) => (
                <Line key={item.id} label={pick(item.name, item.nameEn)} detail={t("units", { n: item.quantity })} value={money(item.revenue)} />
              ))}
            </>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
