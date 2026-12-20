import { FlatList, View } from "react-native";

import { Line, SectionTitle } from "@/components/app/Line";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { pick, t, tableTitle, whenText, type TextKey } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { openedHistoryOrder, type HistoryOrder } from "@/lib/reports";
import { tabular } from "@/lib/text";
import { space } from "@/lib/theme";
import { cn } from "@/lib/utils";

const METHOD: Record<string, TextKey> = { cash: "cash", card: "card", transfer: "transfer", delivery: "delivery" };

function statusKey(status: string): TextKey {
  return status === "paid" ? "hs_paid" : status === "cancelled" ? "hs_cancelled" : "hs_open";
}

function Header({ order }: { order: HistoryOrder }) {
  const place = order.isDelivery ? t("delivery") : tableTitle(order.tableLabel);
  const status = t(statusKey(order.status));
  return (
    <View>
      <View accessible accessibilityLabel={`${place}, ${status}, ${money(order.total)}`} className="gap-inline px-margin">
        <Text className="text-[15px] leading-[20px] text-muted-foreground">
          {order.isSubOrder ? `${place} · ${t("subAccountOne")}` : place}
        </Text>
        <Text className="text-[34px] font-bold leading-[41px] tracking-tight" style={tabular}>
          {money(order.total)}
        </Text>
        <Text className={cn("text-[17px] font-semibold leading-[22px]", order.status === "cancelled" && "text-destructive")}>{status}</Text>
        <Text className="text-[15px] leading-[20px] text-muted-foreground">
          {[whenText(order.createdAt), order.waiter ? `${t("waiter")} ${order.waiter}` : null].filter(Boolean).join(", ")}
        </Text>
      </View>
      {order.cancelReason ? (
        <View className="gap-inline px-margin pt-inset">
          <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("cancelReason")}</Text>
          <Text className="text-[17px] leading-[22px]">{order.cancelReason}</Text>
        </View>
      ) : null}
      <SectionTitle>{t("productsTitle")}</SectionTitle>
    </View>
  );
}

function Footer({ order }: { order: HistoryOrder }) {
  return (
    <View>
      <View className="ml-margin h-hairline bg-border" />
      {order.discount > 0 ? (
        <>
          <Line label={t("subtotal")} value={money(order.subtotal)} />
          <Line label={t("discount")} value={`−${money(order.discount)}`} />
        </>
      ) : null}
      <Line label={t("total")} value={money(order.total)} strong />
      {order.payments.length > 0 ? (
        <>
          <SectionTitle>{t("payments")}</SectionTitle>
          {order.payments.map((payment) => {
            const key = METHOD[payment.method];
            const detail = [whenText(payment.createdAt), payment.tip > 0 ? `${t("tip")} ${money(payment.tip)}` : null].filter(Boolean).join(", ");
            return <Line key={payment.id} label={key ? t(key) : payment.method} detail={detail} value={money(payment.amount)} />;
          })}
        </>
      ) : null}
    </View>
  );
}

export default function HistoryOrderScreen() {
  const clearance = useTabBarClearance();
  const order = openedHistoryOrder();
  if (!order) return <View className="flex-1 bg-background" />;
  return (
    <FlatList
      data={order.items}
      keyExtractor={(item) => item.id}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingTop: space.inset, paddingBottom: clearance + space.group, ...readable }}
      ListHeaderComponent={<Header order={order} />}
      ListFooterComponent={<Footer order={order} />}
      renderItem={({ item }) => (
        <Line label={`${item.quantity}× ${pick(item.name, item.nameEn)}`} {...(item.notes ? { detail: item.notes } : {})} value={money(item.lineTotal)} />
      )}
    />
  );
}
