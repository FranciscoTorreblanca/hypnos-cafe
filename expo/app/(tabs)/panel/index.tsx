import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { Chip } from "@/components/app/Chip";
import { DayBars } from "@/components/app/DayBars";
import { HeatGrid } from "@/components/app/HeatGrid";
import { Line, SectionTitle } from "@/components/app/Line";
import { NavRow } from "@/components/app/NavRow";
import { PeriodChips } from "@/components/app/PeriodChips";
import { SkeletonRows } from "@/components/app/Skeleton";
import { StaffGate } from "@/components/app/StaffGate";
import { StatGrid } from "@/components/app/StatTile";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { getDashboard, getSalesSummary } from "@/lib/api.gen";
import { changePct, periodDays, type Metric } from "@/lib/dashboard";
import { countCharges, pick, t, type TextKey } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { comparisonRanges, type Period } from "@/lib/periods";
import { useAppSession } from "@/lib/session";
import { symbolProps } from "@/lib/symbols";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/useLoad";

const PERIODS: Period[] = ["today", "yesterday", "last7", "thisMonth"];
const METHOD: Record<string, TextKey> = { cash: "cash", card: "card", transfer: "transfer", delivery: "delivery" };
const REFERENCE: Partial<Record<Period, TextKey>> = { today: "refYesterday", yesterday: "refDayBefore", last7: "refPrev7", thisMonth: "refPrevStretch" };

function Panel() {
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const router = useRouter();
  const [period, setPeriod] = useState<Period>("today");
  const [metric, setMetric] = useState<Metric>("sales");
  const [pulling, setPulling] = useState(false);
  const session = useAppSession();
  const businessId = session.status === "ready" ? session.session.currentBusinessId : null;
  const board = useLoad(`board:${businessId}`, () => getDashboard());
  const summary = useLoad(`${businessId}:${period}:${board.data?.timeZone ?? "loading"}`, async () => {
    const timeZone = board.data?.timeZone ?? (await getDashboard()).timeZone;
    const ranges = comparisonRanges(period, new Date(), timeZone);
    const [current, previous] = await Promise.all([getSalesSummary(ranges.current), getSalesSummary(ranges.previous)]);
    return { current, previous };
  });
  const data = summary.data?.current ?? null;
  const days = board.data?.days ?? [];

  // Both summaries use the same business calendar, even when the owner is travelling.
  const { current } = periodDays(days, period);
  const change = data && summary.data ? changePct(data.grossSales, summary.data.previous.grossSales) : null;
  const reference = REFERENCE[period];
  const week = days.slice(-7);
  const highlighted = new Set(period === "today" || period === "yesterday" ? current.map((day) => day.date) : []);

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
            void Promise.all([summary.reload(), board.reload()]).finally(() => setPulling(false));
          }}
        />
      }
    >
      <PeriodChips options={PERIODS} value={period} onChange={setPeriod} />

      {data === null ? (
        summary.failed ? (
          <View className="gap-item px-margin pt-group">
            <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("loadFailed")}</Text>
            <ActionButton label={t("retry")} onPress={() => void summary.reload()} />
          </View>
        ) : (
          <View className="pt-group">
            <SkeletonRows />
          </View>
        )
      ) : (
        <>
          <View accessible accessibilityLabel={`${t("sales")} ${money(data.grossSales)}`} className="gap-inline px-margin pt-group">
            <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("sales")}</Text>
            <Text className="text-[56px] font-bold leading-[66px] tracking-tighter" style={tabular} adjustsFontSizeToFit numberOfLines={1}>
              {money(data.grossSales)}
            </Text>
          </View>
          <View className="min-h-[22px] flex-row items-center gap-inline px-margin">
            {data.payments === 0 ? (
              <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("noSales")}</Text>
            ) : change !== null && reference ? (
              <>
                {change !== 0 ? <SymbolView {...symbolProps(change > 0 ? "arrow.up" : "arrow.down")} size={16} tintColor={c.foreground} /> : null}
                <Text className="flex-1 text-[15px] font-medium leading-[20px]">
                  {change === 0 ? t("sameAs", { ref: t(reference) }) : t(change > 0 ? "moreThan" : "lessThan", { pct: Math.abs(change), ref: t(reference) })}
                </Text>
              </>
            ) : (
              <Text className="text-[15px] leading-[20px] text-muted-foreground">{countCharges(data.payments)}</Text>
            )}
          </View>

          <View className="pt-group">
            <StatGrid
              tiles={[
                { label: t("tipsLabel"), value: money(data.tips) },
                { label: t("avgTicket"), value: money(data.averageTicket) },
                { label: t("chargesLabel"), value: String(data.payments) },
                { label: t("netRevenue"), value: money(data.netRevenue) },
              ]}
            />
          </View>
        </>
      )}

      {board.data ? (
        <>
          <SectionTitle>{t("last7Days")}</SectionTitle>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("chartMetric")} className="flex-row gap-stack px-margin pb-inset">
            <Chip label={t("sales")} selected={metric === "sales"} onPress={() => setMetric("sales")} />
            <Chip label={t("tipsLabel")} selected={metric === "tips"} onPress={() => setMetric("tips")} />
          </View>
          <DayBars days={week} metric={metric} highlighted={highlighted} />

          <SectionTitle>{t("heatTitle")}</SectionTitle>
          <HeatGrid days={days} />

          <SectionTitle>{t("rightNow")}</SectionTitle>
          <Line label={t("tablesOccupied")} value={t("ofTotal", { n: board.data.room.tablesOccupied, total: board.data.room.tablesTotal })} strong />
          <View className="pt-stack">
            <StatGrid
              tiles={[
                { label: t("stPending"), value: String(board.data.room.pending) },
                { label: t("stInProgress"), value: String(board.data.room.inProgress) },
                { label: t("stReady"), value: String(board.data.room.ready) },
                { label: t("stServed"), value: String(board.data.room.served) },
              ]}
            />
          </View>
        </>
      ) : board.failed ? (
        <View className="gap-item px-margin pt-group">
          <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("chartsFailed")}</Text>
          <ActionButton label={t("retry")} variant="quiet" onPress={() => void board.reload()} />
        </View>
      ) : (
        <View className="pt-group">
          <SkeletonRows />
        </View>
      )}

      {data && data.methods.length > 0 ? (
        <>
          <SectionTitle>{t("byMethod")}</SectionTitle>
          {data.methods.map((m) => {
            const key = METHOD[m.method];
            return <Line key={m.method} label={key ? t(key) : m.method} detail={countCharges(m.count)} value={money(m.gross)} />;
          })}
        </>
      ) : null}
      {data && data.topItems.length > 0 ? (
        <>
          <SectionTitle>{t("topProducts")}</SectionTitle>
          {data.topItems.map((item) => (
            <Line key={item.id} label={pick(item.name, item.nameEn)} detail={t("units", { n: item.quantity })} value={money(item.revenue)} />
          ))}
        </>
      ) : null}

      <View className="pt-group">
        <NavRow icon="arrow.counterclockwise" label={t("orderHistory")} onPress={() => router.navigate("/more/history")} />
      </View>
    </ScrollView>
  );
}

export default function PanelScreen() {
  return (
    <StaffGate>
      <Panel />
    </StaffGate>
  );
}
