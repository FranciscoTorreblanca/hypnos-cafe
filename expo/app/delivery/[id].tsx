import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useRef, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Line } from "@/components/app/Line";
import { SkeletonRows } from "@/components/app/Skeleton";
import { EmptyState } from "@/components/native/EmptyState";
import { HeaderActions } from "@/components/native/HeaderActions";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { removeOrderItem, setDeliveryStatus } from "@/lib/api.gen";
import { applyDelivery, deliveryStatusText, deliveryStore, deliveryTitle, type DeliveryOrder } from "@/lib/delivery";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { pick, t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { symbolProps } from "@/lib/symbols";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { uuid } from "@/lib/uuid";

export default function DeliveryOrderScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const c = useThemeColors();
  const toast = useToast();
  const { data, error } = deliveryStore.use();
  const [busy, setBusy] = useState(false);
  // One id for the sale recorded at handover, so a retry after a lost answer never records it twice.
  const paymentId = useRef("");

  useFocusEffect(
    useCallback(() => {
      void deliveryStore.refresh();
    }, []),
  );

  const entry = data?.orders.find((candidate) => candidate.order.id === params.id) ?? null;

  async function advance(current: DeliveryOrder, status: "ready" | "delivered") {
    if (busy) return;
    setBusy(true);
    try {
      if (status === "delivered" && !paymentId.current) paymentId.current = uuid();
      applyDelivery(await setDeliveryStatus({ orderId: current.order.id, status, ...(status === "delivered" ? { paymentId: paymentId.current } : {}) }));
      success();
      toast.show({ message: t(status === "ready" ? "deliveryReadyDone" : "deliveredDone") });
      if (status === "delivered") router.back();
    } catch (failure) {
      toast.show({ message: errorText(failure) });
      void deliveryStore.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(current: DeliveryOrder, itemId: string) {
    deliveryStore.mutate((delivery) => ({
      ...delivery,
      orders: delivery.orders.map((o) => (o.order.id === current.order.id ? { ...o, order: { ...o.order, items: o.order.items.filter((i) => i.id !== itemId) } } : o)),
    }));
    try {
      await removeOrderItem({ orderId: current.order.id, itemId });
      toast.show({ message: t("itemRemoved") });
    } catch (failure) {
      toast.show({ message: errorText(failure) });
    }
    void deliveryStore.refresh();
  }

  if (!entry) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: space.inset }}>
        {data === null && !error ? (
          <SkeletonRows count={4} />
        ) : data === null ? (
          <EmptyState title={t("loadFailed")} description={t("errNetwork")} action={{ label: t("retry"), onPress: () => void deliveryStore.refresh() }} />
        ) : (
          <EmptyState title={t("deliveryOrders")} description={t("deliveryGone")} />
        )}
      </View>
    );
  }

  const { order } = entry;
  const title = deliveryTitle(entry);

  return (
    <>
      <Stack.Screen options={{ title }} />
      <HeaderActions
        actions={
          order.canCancel
            ? [
                {
                  icon: "ellipsis.circle",
                  label: t("more"),
                  menu: [{ label: t("cancelOrder"), icon: "xmark.circle", destructive: true, onPress: () => router.push({ pathname: "/delivery/cancel", params: { id: order.id } }) }],
                },
              ]
            : []
        }
      />
      <View className="flex-1 bg-background">
        <FlatList
          data={order.items}
          keyExtractor={(item) => item.id}
          contentInsetAdjustmentBehavior="automatic"
          className="flex-1"
          contentContainerStyle={{ paddingTop: space.stack, paddingBottom: space.group, ...readable }}
          ItemSeparatorComponent={() => <View className="ml-[68px] h-hairline bg-border" />}
          ListHeaderComponent={<Text className="px-margin pb-stack text-[15px] leading-[20px] text-muted-foreground">{deliveryStatusText(entry.deliveryStatus)}</Text>}
          ListEmptyComponent={<Text className="px-margin py-inset text-[17px] leading-[22px] text-muted-foreground">{t("deliveryNoItems")}</Text>}
          renderItem={({ item }) => {
            const name = pick(item.name, item.nameEn);
            return (
              <View className="min-h-[56px] flex-row items-start gap-item py-item pl-margin pr-stack">
                <Text className="w-[36px] text-[17px] leading-[22px] text-muted-foreground" style={tabular}>
                  {item.quantity}×
                </Text>
                <View className="flex-1 gap-inline">
                  <Text className="text-[17px] leading-[22px]">{name}</Text>
                  {item.notes ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{item.notes}</Text> : null}
                </View>
                <Text className="text-[17px] leading-[22px]" style={tabular}>
                  {money(item.lineTotal)}
                </Text>
                {item.canRemove && entry.canAddItems ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("removeItem", { name })}
                    onPress={() => void remove(entry, item.id)}
                    className="-mt-[11px] min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:bg-secondary"
                  >
                    <SymbolView {...symbolProps("trash")} size={18} tintColor={c.mutedForeground} />
                  </Pressable>
                ) : (
                  <View className="w-item" />
                )}
              </View>
            );
          }}
          ListFooterComponent={
            order.items.length > 0 ? (
              <View className="mt-group">
                <Line label={t("deliverySale")} value={money(order.subtotal)} />
                <Line label={t("deliveryCommission", { name: entry.platformName, pct: entry.commissionPct })} value={`−${money(entry.commission)}`} />
              </View>
            ) : undefined
          }
        />
        <BottomBar>
          <View className="flex-row items-baseline justify-between" style={readable}>
            <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("deliveryNet")}</Text>
            <Text className="text-[34px] font-bold leading-[41px] tracking-tight" style={tabular}>
              {money(entry.net)}
            </Text>
          </View>
          <View className="flex-row gap-item" style={readable}>
            {entry.canAddItems ? (
              <View style={{ flex: 1 }}>
                <ActionButton
                  label={t("add")}
                  variant="quiet"
                  onPress={() => router.push({ pathname: "/order/add", params: { table: "0", orderId: order.id, platform: entry.platformId ?? "none" } })}
                />
              </View>
            ) : null}
            {entry.canMarkReady ? (
              <View style={{ flex: 1.5 }}>
                <ActionButton label={t("markDeliveryReady")} busy={busy} onPress={() => void advance(entry, "ready")} />
              </View>
            ) : entry.canDeliver ? (
              <View style={{ flex: 1.5 }}>
                <ActionButton label={t("markDelivered")} busy={busy} onPress={() => void advance(entry, "delivered")} />
              </View>
            ) : null}
          </View>
        </BottomBar>
      </View>
    </>
  );
}
