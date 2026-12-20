import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { FlatList, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { QtyStepper } from "@/components/app/QtyStepper";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { splitOrder } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { pick, t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { findOrder, findTable, putOrder, tablesStore } from "@/lib/tables";
import { tabular } from "@/lib/text";
import { space } from "@/lib/theme";
import { uuid } from "@/lib/uuid";

export default function SplitScreen() {
  const params = useLocalSearchParams<{ table: string; orderId?: string }>();
  const number = Number(params.table);
  const router = useRouter();
  const toast = useToast();
  const { data } = tablesStore.use();
  const order = findOrder(findTable(data, number), params.orderId);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  // One id for the new sub-check, so a retry after a lost answer never splits twice.
  const newOrderId = useRef(uuid());

  if (!order) return <View className="flex-1 bg-background" />;

  const moved = order.items.reduce((s, item) => s + (picked[item.id] ?? 0), 0);
  const all = order.items.reduce((s, item) => s + item.quantity, 0);
  const amount = order.items.reduce((s, item) => s + (item.lineTotal / item.quantity) * (picked[item.id] ?? 0), 0);
  // Something has to move, and something has to stay.
  const valid = moved > 0 && moved < all;

  async function submit() {
    if (!order || !valid || busy) return;
    setBusy(true);
    try {
      const result = await splitOrder({
        orderId: order.id,
        newOrderId: newOrderId.current,
        selections: order.items.filter((item) => (picked[item.id] ?? 0) > 0).map((item) => ({ itemId: item.id, qty: picked[item.id] ?? 0 })),
      });
      putOrder(result.order);
      putOrder(result.subOrder);
      void tablesStore.refresh();
      router.replace({ pathname: "/order/[table]", params: { table: String(number), orderId: result.subOrder.id } });
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
      void tablesStore.refresh();
    }
  }

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={order.items}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        className="flex-1"
        contentContainerStyle={{ paddingBottom: space.group, ...readable }}
        ListHeaderComponent={<Text className="px-margin py-item text-[15px] leading-[20px] text-muted-foreground">{t("splitHint")}</Text>}
        ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
        renderItem={({ item }) => {
          const name = pick(item.name, item.nameEn);
          return (
            <View className="min-h-[64px] flex-row items-center gap-item px-margin py-item">
              <View className="flex-1 gap-inline">
                <Text className="text-[17px] leading-[22px]">{name}</Text>
                <Text className="text-[15px] leading-[20px] text-muted-foreground" style={tabular}>
                  {item.quantity}× {money(item.lineTotal / item.quantity)}
                </Text>
              </View>
              <QtyStepper label={name} value={picked[item.id] ?? 0} max={item.quantity} onChange={(qty) => setPicked((prev) => ({ ...prev, [item.id]: qty }))} />
            </View>
          );
        }}
      />
      <BottomBar>
        <View style={readable}>
          <ActionButton
            label={valid ? t("createSubAmount", { total: money(amount) }) : t("createSub")}
            busy={busy}
            disabled={!valid}
            onPress={() => void submit()}
          />
        </View>
      </BottomBar>
    </View>
  );
}
