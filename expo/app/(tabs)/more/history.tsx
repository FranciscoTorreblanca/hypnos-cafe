import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { PeriodChips } from "@/components/app/PeriodChips";
import { SkeletonRows } from "@/components/app/Skeleton";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { listOrderHistory } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { t, tableTitle, whenText, type TextKey } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { periodRange, type Period } from "@/lib/periods";
import { openHistoryOrder, type HistoryOrder } from "@/lib/reports";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const PERIODS: Period[] = ["today", "yesterday", "last7", "last30"];

function historyStatus(status: string): TextKey {
  return status === "paid" ? "hs_paid" : status === "cancelled" ? "hs_cancelled" : "hs_open";
}

interface Page {
  period: Period;
  orders: HistoryOrder[];
  next: number | null;
  status: "loading" | "ready" | "failed";
}

export default function HistoryScreen() {
  const router = useRouter();
  const toast = useToast();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const [period, setPeriod] = useState<Period>("today");
  const [page, setPage] = useState<Page>({ period, orders: [], next: null, status: "loading" });
  const [pulling, setPulling] = useState(false);
  const [adding, setAdding] = useState(false);
  const latest = useRef(period);
  latest.current = period;

  const loadFirst = useCallback(async (asked: Period) => {
    const range = periodRange(asked, new Date());
    try {
      const answer = await listOrderHistory({ from: range.start, to: range.end });
      if (latest.current === asked) setPage({ period: asked, orders: answer.orders, next: answer.nextOffset, status: "ready" });
    } catch {
      if (latest.current === asked) setPage((p) => (p.period === asked && p.status === "ready" ? p : { period: asked, orders: [], next: null, status: "failed" }));
    }
  }, []);

  useEffect(() => {
    setPage({ period, orders: [], next: null, status: "loading" });
    void loadFirst(period);
  }, [period, loadFirst]);

  async function loadMore() {
    if (adding || page.next === null) return;
    const asked = period;
    const range = periodRange(asked, new Date());
    setAdding(true);
    try {
      const answer = await listOrderHistory({ from: range.start, to: range.end, offset: page.next });
      if (latest.current === asked) {
        setPage((p) => {
          const known = new Set(p.orders.map((o) => o.id));
          return { ...p, orders: [...p.orders, ...answer.orders.filter((o) => !known.has(o.id))], next: answer.nextOffset };
        });
      }
    } catch (error) {
      toast.show({ message: errorText(error) });
    } finally {
      setAdding(false);
    }
  }

  return (
    <FlatList
      data={page.status === "ready" ? page.orders : []}
      keyExtractor={(order) => order.id}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1, paddingTop: space.inset, paddingBottom: clearance + space.group, ...readable }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={c.mutedForeground}
          onRefresh={() => {
            setPulling(true);
            void loadFirst(period).finally(() => setPulling(false));
          }}
        />
      }
      ListHeaderComponent={
        <View className="pb-inset">
          <PeriodChips options={PERIODS} value={period} onChange={setPeriod} />
        </View>
      }
      ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
      ListEmptyComponent={
        page.status === "loading" ? (
          <SkeletonRows />
        ) : page.status === "failed" ? (
          <View className="gap-item px-margin">
            <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("loadFailed")}</Text>
            <ActionButton label={t("retry")} onPress={() => void loadFirst(period)} />
          </View>
        ) : (
          <Text className="px-margin text-[17px] leading-[22px] text-muted-foreground">{t("noOrders")}</Text>
        )
      }
      ListFooterComponent={
        page.status === "ready" && page.next !== null ? (
          <View className="px-margin pt-inset">
            {adding ? <ActivityIndicator color={c.mutedForeground} /> : <ActionButton label={t("loadMore")} variant="quiet" onPress={() => void loadMore()} />}
          </View>
        ) : undefined
      }
      renderItem={({ item: order }) => {
        const place = order.isDelivery ? t("delivery") : tableTitle(order.tableLabel);
        const title = order.isSubOrder ? `${place} · ${t("subAccountOne")}` : place;
        const detail = [whenText(order.createdAt), order.waiter].filter(Boolean).join(", ");
        const status = t(historyStatus(order.status));
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${detail}, ${status}, ${money(order.total)}`}
            onPress={() => {
              openHistoryOrder(order);
              router.push("/more/history-order");
            }}
            className="min-h-[64px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
          >
            <View className="flex-1 gap-inline">
              <Text className="text-[17px] leading-[22px]">{title}</Text>
              <Text className="text-[15px] leading-[20px] text-muted-foreground">{detail}</Text>
            </View>
            <View className="items-end gap-inline">
              <Text className="text-[17px] font-semibold leading-[22px]" style={tabular}>
                {money(order.total)}
              </Text>
              <Text className={cn("text-[15px] leading-[20px]", order.status === "cancelled" ? "text-destructive" : "text-muted-foreground")}>{status}</Text>
            </View>
          </Pressable>
        );
      }}
    />
  );
}
