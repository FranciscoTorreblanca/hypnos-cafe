import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "@/components/app/ActionButton";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { cancelOrder } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { findOrder, findTable, putOrder, tablesStore } from "@/lib/tables";
import { space } from "@/lib/theme";

export default function CancelOrderScreen() {
  const params = useLocalSearchParams<{ table: string; orderId?: string }>();
  const number = Number(params.table);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { data } = tablesStore.use();
  const table = findTable(data, number);
  const order = findOrder(table, params.orderId);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!order || !table) return <View className="flex-1 bg-background" />;
  const wasSub = table.order?.id !== order.id;

  async function submit() {
    if (!order || !reason.trim() || busy) return;
    setBusy(true);
    try {
      await cancelOrder({ orderId: order.id, reason: reason.trim() });
      putOrder({ ...order, status: "cancelled" });
      void tablesStore.refresh();
      toast.show({ message: t("cancelled") });
      if (wasSub) router.dismissTo({ pathname: "/order/[table]", params: { table: String(number) } });
      else router.dismissTo("/");
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.margin, gap: space.item, ...readable }}
        {...keyboardScrollProps}
      >
        <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("cancelWhy")}</Text>
        <Input
          autoFocus
          multiline
          accessibilityLabel={t("cancelWhy")}
          placeholder={t("cancelPlaceholder")}
          value={reason}
          onChangeText={setReason}
          maxLength={300}
          textAlignVertical="top"
          className="min-h-[96px] text-[17px]"
        />
        <ActionButton
          label={t("cancelOrder")}
          variant="destructive"
          busy={busy}
          disabled={!reason.trim()}
          onPress={() => void submit()}
          className="mt-stack"
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
