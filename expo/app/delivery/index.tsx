import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "@/components/app/ActionButton";
import { Notice } from "@/components/app/Notice";
import { SkeletonRows } from "@/components/app/Skeleton";
import { EmptyState } from "@/components/native/EmptyState";
import { HeaderActions } from "@/components/native/HeaderActions";
import { Text } from "@/components/ui/Text";
import { ApiError } from "@/lib/api.gen";
import { deliveryStatusText, deliveryStore, deliveryTitle } from "@/lib/delivery";
import { countProducts, t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { symbolProps } from "@/lib/symbols";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function DeliveryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const { data, error } = deliveryStore.use();
  const [pulling, setPulling] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void deliveryStore.refresh();
      // Platforms and other phones change these orders too: look again every half minute while this screen is shown.
      const timer = setInterval(() => void deliveryStore.refresh(), 30_000);
      return () => clearInterval(timer);
    }, []),
  );

  if (error instanceof ApiError && error.status === 403) return <Notice title={t("deliveryOrders")} body={t("errForbidden")} />;

  if (data === null) {
    return error ? (
      <Notice title={t("loadFailed")} body={t("errNetwork")}>
        <ActionButton label={t("retry")} onPress={() => void deliveryStore.refresh()} />
      </Notice>
    ) : (
      <View className="flex-1 bg-background" style={{ paddingTop: space.inset }}>
        <SkeletonRows />
      </View>
    );
  }

  const canCreate = data.platforms.length > 0;

  return (
    <>
      <HeaderActions actions={canCreate ? [{ icon: "plus", label: t("newDelivery"), onPress: () => router.push("/delivery/new") }] : []} />
      <FlatList
        data={data.orders}
        keyExtractor={(entry) => entry.order.id}
        contentInsetAdjustmentBehavior="automatic"
        className="flex-1 bg-background"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + space.group, ...readable }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            tintColor={c.mutedForeground}
            onRefresh={() => {
              setPulling(true);
              void deliveryStore.refresh().finally(() => setPulling(false));
            }}
          />
        }
        ItemSeparatorComponent={() => <View className="ml-[48px] h-hairline bg-border" />}
        ListEmptyComponent={
          canCreate ? (
            <EmptyState title={t("deliveryEmptyTitle")} description={t("deliveryEmptyBody")} action={{ label: t("newDelivery"), onPress: () => router.push("/delivery/new") }} />
          ) : (
            <EmptyState title={t("noPlatformsTitle")} description={t("noPlatformsBody")} />
          )
        }
        renderItem={({ item: entry }) => {
          const title = deliveryTitle(entry);
          const status = deliveryStatusText(entry.deliveryStatus);
          const detail = countProducts(entry.order.items.reduce((s, item) => s + item.quantity, 0));
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={[title, status, detail, money(entry.order.subtotal)].join(", ")}
              onPress={() => router.push({ pathname: "/delivery/[id]", params: { id: entry.order.id } })}
              className="min-h-[68px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
            >
              <View className={cn("h-[12px] w-[12px] rounded-full", entry.deliveryStatus === "ready" ? "bg-sky-500 dark:bg-sky-400" : "bg-amber-500 dark:bg-amber-400")} />
              <View className="flex-1 gap-inline">
                <Text className="text-[17px] font-semibold leading-[22px]">{title}</Text>
                <Text className="text-[15px] leading-[20px] text-muted-foreground">{`${status}, ${detail}`}</Text>
              </View>
              <Text className="text-[17px] font-semibold leading-[22px]" style={tabular}>
                {money(entry.order.subtotal)}
              </Text>
              <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
            </Pressable>
          );
        }}
      />
    </>
  );
}
