import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Chip } from "@/components/app/Chip";
import { Field } from "@/components/app/Field";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { setOrderDiscount } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money, parseAmount } from "@/lib/money";
import { keyboardScrollProps } from "@/lib/motion";
import { findOrder, findTable, putOrder, tablesStore } from "@/lib/tables";
import { tabular } from "@/lib/text";
import { space } from "@/lib/theme";

const OPTIONS = [0, 5, 10, 15, 20, 50];

export default function DiscountScreen() {
  const params = useLocalSearchParams<{ table: string; orderId?: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data } = tablesStore.use();
  const order = findOrder(findTable(data, Number(params.table)), params.orderId);
  const [percent, setPercent] = useState<number | null>(order ? (OPTIONS.includes(order.generalDiscountPct) ? order.generalDiscountPct : null) : 0);
  const [custom, setCustom] = useState(order && !OPTIONS.includes(order.generalDiscountPct) ? String(order.generalDiscountPct) : "");
  const [amountText, setAmountText] = useState(order && order.generalDiscountAmount > 0 ? String(order.generalDiscountAmount) : "");
  const [busy, setBusy] = useState(false);

  if (!order) return <View className="flex-1 bg-background" />;

  const chosen = Math.min(100, percent ?? parseAmount(custom));
  // The fixed part comes off after the percentage and never takes more than what is left.
  const afterPercent = order.subtotal * (1 - chosen / 100);
  const amount = Math.min(parseAmount(amountText), Math.round(afterPercent * 100) / 100);
  const total = Math.max(0, Math.round((afterPercent - amount) * 100) / 100);

  async function submit() {
    if (!order || busy) return;
    setBusy(true);
    try {
      const result = await setOrderDiscount({ orderId: order.id, percent: chosen, amount });
      putOrder(result.order);
      toast.show({ message: chosen > 0 || amount > 0 ? t("discountApplied") : t("discountRemoved") });
      router.back();
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
      void tablesStore.refresh();
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View className="flex-1 bg-background">
        <ScrollView
          className="flex-1"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ padding: space.margin, paddingBottom: space.group, gap: space.inset, ...readable }}
          {...keyboardScrollProps}
        >
          <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${t("newTotal")} ${money(total)}`} className="gap-inline">
            <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("newTotal")}</Text>
            <Text className="text-[34px] font-bold leading-[41px] tracking-tight" style={tabular}>
              {money(total)}
            </Text>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("discount")} className="flex-row flex-wrap gap-stack">
            {OPTIONS.map((option) => (
              <Chip
                key={option}
                label={option === 0 ? t("noDiscount") : `${option}%`}
                selected={percent === option}
                onPress={() => {
                  setPercent(option);
                  setCustom("");
                }}
              />
            ))}
          </View>
          <Field
            label={t("otherPercent")}
            value={custom}
            onChangeText={(text) => {
              setCustom(text);
              setPercent(text.trim() ? null : 0);
            }}
            keyboardType="decimal-pad"
            placeholder="%"
          />
          <Field label={t("amountOff")} hint={t("amountOffHint")} value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" placeholder="$0" />
        </ScrollView>
        <BottomBar>
          <View style={readable}>
            <ActionButton label={t("applyDiscount")} busy={busy} onPress={() => void submit()} />
          </View>
        </BottomBar>
      </View>
    </KeyboardAvoidingView>
  );
}
