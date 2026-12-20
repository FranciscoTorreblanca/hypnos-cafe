import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { Notice } from "@/components/app/Notice";
import { StaffGate } from "@/components/app/StaffGate";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { SkeletonRows } from "@/components/app/Skeleton";
import { EmptyState } from "@/components/native/EmptyState";
import { HeaderActions } from "@/components/native/HeaderActions";
import { Text } from "@/components/ui/Text";
import { deliveryCount, deliveryStore } from "@/lib/delivery";
import { countProducts, t, tableTitle } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { useAppSession } from "@/lib/session";
import { symbolProps } from "@/lib/symbols";
import { tablesStore, type Order, type Table } from "@/lib/tables";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Row = { key: string; table: Table; order: Order | null; sub: number };

function statusOf(order: Order | null): { label: string; dot: string } {
  if (!order) return { label: t("free"), dot: "bg-emerald-500 dark:bg-emerald-400" };
  if (order.status === "ready") return { label: t("ready"), dot: "bg-sky-500 dark:bg-sky-400" };
  if (order.status === "served") return { label: t("served"), dot: "bg-violet-500 dark:bg-violet-400" };
  if (order.status === "pending") return { label: t("pendingSend"), dot: "bg-amber-500 dark:bg-amber-400" };
  return { label: t("occupied"), dot: "bg-amber-500 dark:bg-amber-400" };
}

export default function TablesScreen() {
  const state = useAppSession();
  const router = useRouter();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const { data, error } = tablesStore.use();
  const delivery = deliveryStore.use();
  const [pulling, setPulling] = useState(false);

  const session = state.status === "ready" ? state.session : null;
  const usable = Boolean(session && session.isStaff && session.currentBusinessId && !session.attendanceRequired);
  const businessId = session?.currentBusinessId;
  const hasDelivery = Boolean(usable && session?.features.delivery);

  useFocusEffect(
    useCallback(() => {
      if (!usable) return;
      const look = () => {
        void tablesStore.refresh();
        if (hasDelivery) void deliveryStore.refresh();
      };
      look();
      // Other phones and the web app change the room too: look again every half minute while this screen is shown.
      const timer = setInterval(look, 30_000);
      return () => clearInterval(timer);
    }, [usable, businessId, hasDelivery]),
  );

  const rows = useMemo<Row[]>(
    () =>
      (data ?? []).flatMap((table) => [
        { key: `t${table.number}`, table, order: table.order, sub: 0 },
        ...table.subOrders.map((order, i) => ({ key: `s${order.id}`, table, order, sub: i + 1 })),
      ]),
    [data],
  );

  const openRow = (row: Row) => {
    const table = String(row.table.number);
    if (!row.order) router.push({ pathname: "/order/add", params: { table } });
    else if (row.sub) router.push({ pathname: "/order/[table]", params: { table, orderId: row.order.id } });
    else router.push({ pathname: "/order/[table]", params: { table } });
  };

  if (!session) return null;

  const actions = <HeaderActions actions={
        usable
          ? [
              ...(rows.length > 1 ? [{ icon: "arrow.up.arrow.down" as const, label: t("reorderTables"), onPress: () => router.push("/reorder-tables") }] : []),
              { icon: "plus" as const, label: t("newTable"), onPress: () => router.push("/new-table") },
            ]
          : []
      } />;

  if (!usable) return <StaffGate>{null}</StaffGate>;

  const business = session.businesses.find((b) => b.id === session.currentBusinessId);

  return (
    <>
      {actions}
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        contentInsetAdjustmentBehavior="automatic"
        className="flex-1 bg-background"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: clearance + space.group, ...readable }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            tintColor={c.mutedForeground}
            onRefresh={() => {
              setPulling(true);
              void tablesStore.refresh().finally(() => setPulling(false));
            }}
          />
        }
        ListHeaderComponent={
          (session.businesses.length > 1 && business) || hasDelivery ? (
            <View>
              {session.businesses.length > 1 && business ? (
                <Text className="px-margin pb-stack text-[15px] leading-[20px] text-muted-foreground">{business.name}</Text>
              ) : null}
              {hasDelivery ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t("delivery")}, ${deliveryCount(delivery.data?.orders.length ?? 0)}`}
                  onPress={() => router.push("/delivery")}
                  className="min-h-[68px] flex-row items-center gap-item border-b border-border px-margin py-item active:bg-secondary"
                >
                  <SymbolView {...symbolProps("bicycle")} size={22} tintColor={c.foreground} />
                  <View className="flex-1 gap-inline">
                    <Text className="text-[17px] font-semibold leading-[22px]">{t("delivery")}</Text>
                    <Text className="text-[15px] leading-[20px] text-muted-foreground">{deliveryCount(delivery.data?.orders.length ?? 0)}</Text>
                  </View>
                  <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
                </Pressable>
              ) : null}
            </View>
          ) : undefined
        }
        ItemSeparatorComponent={() => <View className="ml-[48px] h-hairline bg-border" />}
        ListEmptyComponent={
          data === null ? (
            error ? (
              <Notice title={t("loadFailed")} body={t("errNetwork")}>
                <ActionButton label={t("retry")} onPress={() => void tablesStore.refresh()} />
              </Notice>
            ) : (
              <SkeletonRows />
            )
          ) : (
            <EmptyState
              title={t("noTablesTitle")}
              description={t("noTablesBody")}
              action={{ label: t("newTable"), onPress: () => router.push("/new-table") }}
            />
          )
        }
        renderItem={({ item: row }) => {
          const status = statusOf(row.order);
          const title = row.sub ? t("subAccount", { n: row.sub }) : tableTitle(row.table.label);
          const detail = row.order ? countProducts(row.order.items.reduce((s, i) => s + i.quantity, 0)) : null;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={[title, status.label, detail, row.order ? money(row.order.total) : null].filter(Boolean).join(", ")}
              onPress={() => openRow(row)}
              className={cn("min-h-[68px] flex-row items-center gap-item px-margin py-item active:bg-secondary", row.sub ? "pl-[48px]" : "")}
            >
              {row.sub ? null : <View className={cn("h-[12px] w-[12px] rounded-full", status.dot)} />}
              <View className="flex-1 gap-inline">
                <Text className={cn("leading-[22px]", row.sub ? "text-[15px] font-medium" : "text-[17px] font-semibold")}>{title}</Text>
                <Text className="text-[15px] leading-[20px] text-muted-foreground">
                  {row.sub ? detail : detail ? `${status.label}, ${detail}` : status.label}
                </Text>
              </View>
              {row.order ? (
                <Text className="text-[17px] font-semibold leading-[22px]" style={tabular}>
                  {money(row.order.total)}
                </Text>
              ) : null}
              <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
            </Pressable>
          );
        }}
      />
    </>
  );
}
