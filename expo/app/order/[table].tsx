import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { SkeletonRows } from "@/components/app/Skeleton";
import { EmptyState } from "@/components/native/EmptyState";
import { HeaderActions } from "@/components/native/HeaderActions";
import type { HeaderMenuItem } from "@/components/native/types";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { removeOrderItem, sendOrderToKitchen } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { countProducts, pick, t, tableTitle, type TextKey } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { symbolProps } from "@/lib/symbols";
import { findOrder, findTable, putOrder, tablesStore, type Order, type OrderItem } from "@/lib/tables";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const STATUS_KEYS: Record<string, TextKey> = {
  pending: "st_pending",
  in_progress: "st_in_progress",
  ready: "st_ready",
  served: "st_served",
  completed: "st_completed",
};

export default function OrderScreen() {
  const params = useLocalSearchParams<{ table: string; orderId?: string }>();
  const number = Number(params.table);
  const router = useRouter();
  const c = useThemeColors();
  const toast = useToast();
  const { data, error } = tablesStore.use();
  const [sending, setSending] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void tablesStore.refresh();
    }, []),
  );

  const table = findTable(data, number);
  const order = findOrder(table, params.orderId);
  const subIndex = table && order ? table.subOrders.findIndex((sub) => sub.id === order.id) : -1;
  const baseTitle = table ? tableTitle(table.label) : "";
  const title = subIndex >= 0 ? `${baseTitle}, ${t("subAccount", { n: subIndex + 1 }).toLowerCase()}` : baseTitle;
  const route = { table: String(number), ...(order ? { orderId: order.id } : {}) };

  async function send(current: Order) {
    setSending(true);
    // Shown as sent at once; the server's copy replaces it when it answers.
    putOrder({ ...current, status: "in_progress", canSend: false, canPay: true });
    try {
      const result = await sendOrderToKitchen({ orderId: current.id });
      putOrder(result.order);
      success();
      toast.show({ message: t("sentKitchen") });
    } catch (failure) {
      toast.show({ message: errorText(failure) });
      void tablesStore.refresh();
    } finally {
      setSending(false);
    }
  }

  async function remove(current: Order, item: OrderItem) {
    putOrder({ ...current, items: current.items.filter((i) => i.id !== item.id) });
    try {
      const result = await removeOrderItem({ orderId: current.id, itemId: item.id });
      putOrder(result.order);
      toast.show({ message: t("itemRemoved") });
    } catch (failure) {
      toast.show({ message: errorText(failure) });
      void tablesStore.refresh();
    }
  }

  const menu: HeaderMenuItem[] = [];
  if (order?.canSplit) menu.push({ label: t("split"), icon: "scissors", onPress: () => router.push({ pathname: "/order/split", params: route }) });
  if (order?.canAddItems) menu.push({ label: t("discount"), icon: "tag", onPress: () => router.push({ pathname: "/order/discount", params: route }) });
  if (order?.canCancel)
    menu.push({ label: t("cancelOrder"), icon: "xmark.circle", destructive: true, onPress: () => router.push({ pathname: "/order/cancel", params: route }) });

  const head = (
    <>
      <Stack.Screen options={{ title }} />
      <HeaderActions actions={menu.length > 0 ? [{ icon: "ellipsis.circle", label: t("more"), menu }] : []} />
    </>
  );

  if (!order) {
    return (
      <>
        {head}
        <View className="flex-1 bg-background" style={{ paddingTop: space.inset }}>
          {data === null && !error ? (
            <SkeletonRows count={4} />
          ) : data === null ? (
            <EmptyState title={t("loadFailed")} description={t("errNetwork")} action={{ label: t("retry"), onPress: () => void tablesStore.refresh() }} />
          ) : (
            <EmptyState
              title={t("noOrderTitle")}
              description={t("noOrderBody")}
              action={{ label: t("addProducts"), onPress: () => router.replace({ pathname: "/order/add", params: { table: String(number) } }) }}
            />
          )}
        </View>
      </>
    );
  }

  const discounted = order.total < order.subtotal;
  const subOrders = subIndex < 0 && table ? table.subOrders : [];

  return (
    <>
      {head}
      <View className="flex-1 bg-background">
        <FlatList
          data={order.items}
          keyExtractor={(item) => item.id}
          contentInsetAdjustmentBehavior="automatic"
          className="flex-1"
          contentContainerStyle={{ paddingTop: space.stack, paddingBottom: space.group, ...readable }}
          ItemSeparatorComponent={() => <View className="ml-[68px] h-hairline bg-border" />}
          ListEmptyComponent={<Text className="px-margin py-inset text-[17px] leading-[22px] text-muted-foreground">{t("noOrderBody")}</Text>}
          renderItem={({ item }) => {
            const name = pick(item.name, item.nameEn);
            const statusKey = STATUS_KEYS[item.status];
            const combo = item.comboName ? pick(item.comboName, item.comboNameEn) : null;
            const off = [item.discountPct > 0 ? `−${item.discountPct}%` : null, item.discountAmount > 0 ? `−${money(item.discountAmount)}` : null].filter(Boolean).join(" ");
            return (
              <View className="min-h-[56px] flex-row items-start gap-item py-item pl-margin pr-stack">
                <Text className="w-[36px] text-[17px] leading-[22px] text-muted-foreground" style={tabular}>
                  {item.quantity}×
                </Text>
                <View className="flex-1 gap-inline">
                  {combo ? <Text className="text-[13px] font-semibold leading-[18px] text-muted-foreground">{combo}</Text> : null}
                  <Text className="text-[17px] leading-[22px]">{name}</Text>
                  {off ? <Text className="text-[15px] leading-[20px] text-emerald-700 dark:text-emerald-300">{off}</Text> : null}
                  {item.notes ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{item.notes}</Text> : null}
                  {order.status !== "pending" && statusKey ? (
                    <Text
                      className={cn(
                        "text-[13px] font-medium leading-[18px]",
                        item.status === "ready" || item.status === "completed" ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground",
                      )}
                    >
                      {t(statusKey)}
                    </Text>
                  ) : null}
                </View>
                <Text className="text-[17px] leading-[22px]" style={tabular}>
                  {money(item.lineTotal)}
                </Text>
                {item.canDiscount ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("itemDiscountFor", { name })}
                    onPress={() => router.push({ pathname: "/order/discount", params: { ...route, item: item.id } })}
                    className="-mt-[11px] min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:bg-secondary"
                  >
                    <SymbolView {...symbolProps("tag")} size={18} tintColor={off ? c.primary : c.mutedForeground} />
                  </Pressable>
                ) : null}
                {item.canRemove ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("removeItem", { name })}
                    onPress={() => void remove(order, item)}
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
            subOrders.length > 0 || discounted ? (
              <View className="mt-group">
                {discounted ? (
                  <View className="gap-stack px-margin">
                    <View className="flex-row justify-between">
                      <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("subtotal")}</Text>
                      <Text className="text-[15px] leading-[20px] text-muted-foreground" style={tabular}>
                        {money(order.subtotal)}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("discount")}</Text>
                      <Text className="text-[15px] leading-[20px] text-emerald-700 dark:text-emerald-300" style={tabular}>
                        −{money(order.subtotal - order.total)}
                      </Text>
                    </View>
                  </View>
                ) : null}
                {subOrders.length > 0 ? (
                  <View className={discounted ? "mt-group" : ""}>
                    <Text accessibilityRole="header" className="px-margin pb-stack text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("subAccounts")}</Text>
                    {subOrders.map((sub, i) => (
                      <Pressable
                        key={sub.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${t("subAccount", { n: i + 1 })}, ${money(sub.total)}`}
                        onPress={() => router.push({ pathname: "/order/[table]", params: { table: String(number), orderId: sub.id } })}
                        className="min-h-[52px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
                      >
                        <View className="flex-1 gap-inline">
                          <Text className="text-[17px] leading-[22px]">{t("subAccount", { n: i + 1 })}</Text>
                          <Text className="text-[15px] leading-[20px] text-muted-foreground">
                            {countProducts(sub.items.reduce((s, item) => s + item.quantity, 0))}
                          </Text>
                        </View>
                        <Text className="text-[17px] leading-[22px]" style={tabular}>
                          {money(sub.total)}
                        </Text>
                        <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : undefined
          }
        />
        <BottomBar>
          <View className="flex-row items-baseline justify-between" style={readable}>
            <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("total")}</Text>
            <Text className="text-[34px] font-bold leading-[41px] tracking-tight" style={tabular}>
              {money(order.total)}
            </Text>
          </View>
          <View className="flex-row gap-item" style={readable}>
            {order.canAddItems ? (
              <View style={{ flex: 1 }}>
                <ActionButton label={t("add")} variant="quiet" onPress={() => router.push({ pathname: "/order/add", params: route })} />
              </View>
            ) : null}
            {order.canSend || sending ? (
              <View style={{ flex: 1.5 }}>
                <ActionButton label={t("sendKitchen")} busy={sending} onPress={() => void send(order)} />
              </View>
            ) : order.canPay ? (
              <View style={{ flex: 1.5 }}>
                <ActionButton label={t("charge")} onPress={() => router.push({ pathname: "/order/pay", params: route })} />
              </View>
            ) : null}
          </View>
        </BottomBar>
      </View>
    </>
  );
}
