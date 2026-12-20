import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Chip } from "@/components/app/Chip";
import { Field } from "@/components/app/Field";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { setOrderDiscount, setOrderItemDiscount } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { pick, t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money, parseAmount } from "@/lib/money";
import { keyboardScrollProps } from "@/lib/motion";
import { discountPreview } from "@/lib/orderRules";
import { findOrder, findTable, putOrder, tablesStore } from "@/lib/tables";
import { tabular } from "@/lib/text";
import { space } from "@/lib/theme";

const OPTIONS = [0, 5, 10, 15, 20, 50];

export default function DiscountScreen() {
  // With `item`, the discount is for that one product instead of the whole order.
  const params = useLocalSearchParams<{ table: string; orderId?: string; item?: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data } = tablesStore.use();
  const order = findOrder(findTable(data, Number(params.table)), params.orderId);
  const item = params.item ? (order?.items.find((i) => i.id === params.item) ?? null) : null;
  const savedPct = item ? item.discountPct : (order?.generalDiscountPct ?? 0);
  const savedAmount = item ? item.discountAmount : (order?.generalDiscountAmount ?? 0);
  const [percent, setPercent] = useState<number | null>(OPTIONS.includes(savedPct) ? savedPct : null);
  const [custom, setCustom] = useState(OPTIONS.includes(savedPct) ? "" : String(savedPct));
  const [amountText, setAmountText] = useState(savedAmount > 0 ? String(savedAmount) : "");
  const [busy, setBusy] = useState(false);

  if (!order || (params.item && !item)) return <View className="flex-1 bg-background" />;

  // The fixed part comes off after the percentage and never takes more than what is left.
  const base = item ? item.quantity * item.unitPrice : order.subtotal;
  const { percent: chosen, amount, total } = discountPreview(base, percent ?? parseAmount(custom), parseAmount(amountText));

  const heading = item ? `${item.quantity}× ${pick(item.name, item.nameEn)}` : t("newTotal");

  async function submit() {
    if (!order || busy) return;
    setBusy(true);
    try {
      const result = item
        ? await setOrderItemDiscount({ orderId: order.id, itemId: item.id, percent: chosen, amount })
        : await setOrderDiscount({ orderId: order.id, percent: chosen, amount });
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
          <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${heading} ${money(total)}`} className="gap-inline">
            <Text className="text-[15px] leading-[20px] text-muted-foreground">{heading}</Text>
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
