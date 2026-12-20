import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { Notice } from "@/components/app/Notice";
import { SkeletonRows } from "@/components/app/Skeleton";
import { StaffGate, useCanWork } from "@/components/app/StaffGate";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { EmptyState } from "@/components/native/EmptyState";
import { useNow } from "@/components/native/useNow";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { setKitchenItemStatus } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { success, tick } from "@/lib/haptics";
import { pick, t, tableTitle, type TextKey } from "@/lib/i18n";
import { clockText, paceOf, type Pace } from "@/lib/kitchen";
import { readable } from "@/lib/layout";
import { kitchenStore, type KitchenItem } from "@/lib/station";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const PACE_TEXT: Record<Pace, TextKey> = { untimed: "paceWaiting", on_time: "paceOnTime", near_limit: "paceNear", late: "paceLate" };
// Said in words as well as in color, so the state never depends on telling hues apart.
const PACE_COLOR: Record<Pace, string> = {
  untimed: "text-foreground",
  on_time: "text-foreground",
  near_limit: "text-amber-700 dark:text-amber-300",
  late: "text-destructive",
};

function KitchenRow({ item, skew, onMove }: { item: KitchenItem; skew: number; onMove: (item: KitchenItem, status: "in_progress" | "ready") => void }) {
  const now = useNow("second");
  const from = Date.parse(item.startedAt ?? item.receivedAt) + skew;
  const elapsed = Math.max(0, Math.floor((now.getTime() - from) / 1000));
  const pace = paceOf(elapsed, item.targetSeconds, item.warningSeconds);
  const name = pick(item.name, item.nameEn);
  const place = item.isDelivery ? t("delivery") : tableTitle(item.tableLabel);
  const state = item.status === "in_progress" ? t("st_in_progress") : t("st_pending");
  const paceLabel = pace === "untimed" ? state : t(PACE_TEXT[pace]);
  return (
    <View className="gap-item px-margin py-inset">
      <View
        accessible
        accessibilityLabel={[`${item.quantity} ${name}`, place, item.notes, state, t("waitFor", { time: clockText(elapsed) }), pace === "untimed" ? null : paceLabel]
          .filter(Boolean)
          .join(", ")}
        className="flex-row items-start gap-item"
      >
        <View className="flex-1 gap-inline">
          <Text className="text-[17px] font-semibold leading-[22px]">
            {item.quantity}× {name}
          </Text>
          <Text className="text-[15px] leading-[20px] text-muted-foreground">{place}</Text>
          {item.notes ? <Text className="text-[15px] leading-[20px]">{item.notes}</Text> : null}
        </View>
        <View className="items-end gap-inline">
          <Text className={cn("text-[22px] font-semibold leading-[28px]", PACE_COLOR[pace])} style={tabular}>
            {clockText(elapsed)}
          </Text>
          <Text className={cn("text-[13px] font-medium leading-[18px]", pace === "untimed" || pace === "on_time" ? "text-muted-foreground" : PACE_COLOR[pace])}>
            {paceLabel}
          </Text>
        </View>
      </View>
      <View className="flex-row gap-stack">
        {item.status === "pending" ? (
          <View className="flex-1">
            <ActionButton label={t("start")} accessibilityLabel={t("startItem", { name })} variant="quiet" onPress={() => onMove(item, "in_progress")} />
          </View>
        ) : null}
        <View className="flex-1">
          <ActionButton label={t("markReady")} accessibilityLabel={t("readyItem", { name })} onPress={() => onMove(item, "ready")} />
        </View>
      </View>
    </View>
  );
}

export default function KitchenScreen() {
  const usable = useCanWork();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const toast = useToast();
  const { data, error } = kitchenStore.use();
  const [pulling, setPulling] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!usable) return;
      void kitchenStore.refresh();
      // Waiters send dishes from other phones: look again every fifteen seconds while the kitchen is on screen.
      const timer = setInterval(() => void kitchenStore.refresh(), 15_000);
      return () => clearInterval(timer);
    }, [usable]),
  );

  async function move(item: KitchenItem, status: "in_progress" | "ready") {
    // Shown at once; the server's list replaces it when it answers.
    kitchenStore.mutate((state) => ({
      ...state,
      items:
        status === "ready"
          ? state.items.filter((i) => i.id !== item.id)
          : state.items.map((i) => (i.id === item.id ? { ...i, status, startedAt: i.startedAt ?? new Date(Date.now() - state.skew).toISOString() } : i)),
    }));
    if (status === "ready") success();
    else tick();
    try {
      await setKitchenItemStatus({ itemId: item.id, status });
      if (status === "ready") toast.show({ message: t("itemReady", { name: pick(item.name, item.nameEn) }) });
    } catch (failure) {
      toast.show({ message: errorText(failure) });
    }
    void kitchenStore.refresh();
  }

  if (!usable) return <StaffGate>{null}</StaffGate>;

  return (
    <FlatList
      data={data?.items ?? []}
      keyExtractor={(item) => item.id}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: clearance + space.group, ...readable }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={c.mutedForeground}
          onRefresh={() => {
            setPulling(true);
            void kitchenStore.refresh().finally(() => setPulling(false));
          }}
        />
      }
      ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
      ListEmptyComponent={
        data === null ? (
          error ? (
            <Notice title={t("loadFailed")} body={t("errNetwork")}>
              <ActionButton label={t("retry")} onPress={() => void kitchenStore.refresh()} />
            </Notice>
          ) : (
            <SkeletonRows />
          )
        ) : (
          <EmptyState title={t("kitchenEmptyTitle")} description={t("kitchenEmptyBody")} />
        )
      }
      renderItem={({ item }) => <KitchenRow item={item} skew={data?.skew ?? 0} onMove={(target, status) => void move(target, status)} />}
    />
  );
}
