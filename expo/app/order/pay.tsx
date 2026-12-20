import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Chip } from "@/components/app/Chip";
import { Field } from "@/components/app/Field";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Toggle } from "@/components/native/Toggle";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { payOrder } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { t, tableTitle } from "@/lib/i18n";
import { splitAmounts } from "@/lib/kitchen";
import { readable } from "@/lib/layout";
import { money, parseAmount } from "@/lib/money";
import { keyboardScrollProps } from "@/lib/motion";
import { closeOrder, findOrder, findTable, tablesStore } from "@/lib/tables";
import { tabular } from "@/lib/text";
import { space } from "@/lib/theme";
import { uuid } from "@/lib/uuid";
import { cn } from "@/lib/utils";

type Method = "cash" | "card" | "transfer";
const TIPS = [0, 10, 15, 20];

export default function PayScreen() {
  const params = useLocalSearchParams<{ table: string; orderId?: string }>();
  const number = Number(params.table);
  const router = useRouter();
  const toast = useToast();
  const { data } = tablesStore.use();
  const table = findTable(data, number);
  const order = findOrder(table, params.orderId);

  const [tipPct, setTipPct] = useState<number | null>(0);
  const [tipText, setTipText] = useState("");
  const [method, setMethod] = useState<Method>("cash");
  const [received, setReceived] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  // One id for this payment, so a retry after a lost answer never charges twice.
  const paymentId = useRef(uuid());
  const secondId = useRef(uuid());
  const [split, setSplit] = useState(false);
  const [firstText, setFirstText] = useState("");
  const [secondMethod, setSecondMethod] = useState<Method>("card");

  if (!order || !table) return <View className="flex-1 bg-background" />;

  const due = order.total;
  // Suggested tips are whole pesos, as on the web app.
  const tip = tipPct === null ? parseAmount(tipText) : Math.round((due * tipPct) / 100);
  const grand = Math.round((due + tip) * 100) / 100;
  const cashIn = parseAmount(received);
  const label = tableTitle(table.label);
  const wasSub = table.order?.id !== order.id;
  const METHODS: { label: string; value: Method }[] = [
    { label: t("cash"), value: "cash" },
    { label: t("card"), value: "card" },
    { label: t("transfer"), value: "transfer" },
  ];
  const methodName = (value: Method) => METHODS.find((m) => m.value === value)?.label ?? "";
  const parts = split ? splitAmounts(due, parseAmount(firstText)) : null;
  const ref = reference.trim() ? { reference: reference.trim() } : {};

  async function submit() {
    if (!order || busy) return;
    if (split && !parts) {
      toast.show({ message: t("splitInvalid") });
      return;
    }
    setBusy(true);
    try {
      await payOrder({
        orderId: order.id,
        // The tip rides on the first part; together the parts add up to the check.
        parts: parts
          ? [
              { id: paymentId.current, method, amount: parts.first, tip, ...(method === "transfer" ? ref : {}) },
              { id: secondId.current, method: secondMethod, amount: parts.second, tip: 0, ...(secondMethod === "transfer" ? ref : {}) },
            ]
          : [{ id: paymentId.current, method, amount: due, tip, ...(method === "transfer" ? ref : {}) }],
      });
      closeOrder(number, order.id);
      void tablesStore.refresh();
      success();
      toast.show({ message: wasSub ? t("paidSub") : t("paid", { table: label }) });
      // A sub-check returns to the table's main check; the main check returns to the room.
      if (wasSub) router.dismissTo({ pathname: "/order/[table]", params: { table: String(number) } });
      else router.dismissTo("/");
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
          contentContainerStyle={{ padding: space.margin, paddingBottom: space.group, ...readable }}
          {...keyboardScrollProps}
        >
          <Text className="text-[15px] leading-[20px] text-muted-foreground">{label}</Text>
          <Text
            accessibilityLabel={`${t("total")} ${money(grand)}`}
            className="text-[56px] font-bold leading-[66px] tracking-tighter"
            style={tabular}
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {money(grand)}
          </Text>
          {tip > 0 ? (
            <View className="mt-stack gap-inline">
              <View className="flex-row justify-between">
                <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("bill")}</Text>
                <Text className="text-[15px] leading-[20px] text-muted-foreground" style={tabular}>
                  {money(due)}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("tip")}</Text>
                <Text className="text-[15px] leading-[20px] text-muted-foreground" style={tabular}>
                  {money(tip)}
                </Text>
              </View>
            </View>
          ) : null}

          <Text accessibilityRole="header" className="mt-group pb-item text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("tip")}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("tip")} className="flex-row flex-wrap gap-stack">
            {TIPS.map((pct) => (
              <Chip
                key={pct}
                label={pct === 0 ? t("noTip") : `${pct}%`}
                selected={tipPct === pct}
                onPress={() => {
                  setTipPct(pct);
                  setTipText("");
                }}
              />
            ))}
          </View>
          <View className="mt-item">
            <Field
              label={t("otherTip")}
              placeholder="$0"
            value={tipText}
            onChangeText={(text) => {
              setTipText(text);
              setTipPct(text.trim() ? null : 0);
            }}
            keyboardType="decimal-pad"
            />
          </View>

          <Text accessibilityRole="header" className="mt-group pb-item text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("method")}</Text>
          <SegmentedControl<Method> options={METHODS} value={method} onChange={setMethod} />
          {method === "cash" && !split ? (
            <View className="mt-inset gap-stack">
              <Field label={t("received")} placeholder="$0" value={received} onChangeText={setReceived} keyboardType="decimal-pad" />
              {cashIn > 0 ? (
                <View
                  accessible
                  accessibilityLiveRegion="polite"
                  accessibilityLabel={`${cashIn >= grand ? t("change") : t("missing")} ${money(Math.abs(cashIn - grand))}`}
                  className="flex-row items-baseline justify-between"
                >
                  <Text className="text-[17px] leading-[22px] text-muted-foreground">{cashIn >= grand ? t("change") : t("missing")}</Text>
                  <Text className={cn("text-[22px] font-semibold leading-[28px]", cashIn < grand && "text-destructive")} style={tabular}>
                    {money(Math.abs(cashIn - grand))}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
          <View className="mt-inset">
            <Toggle label={t("splitPayment")} value={split} onChange={setSplit} />
          </View>
          {split ? (
            <View className="mt-item gap-inset">
              <Field
                label={t("amountWith", { method: methodName(method).toLowerCase() })}
                placeholder="$0"
                value={firstText}
                onChangeText={setFirstText}
                keyboardType="decimal-pad"
              />
              <View className="gap-stack">
                <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("restWith")}</Text>
                <SegmentedControl<Method> options={METHODS} value={secondMethod} onChange={setSecondMethod} />
              </View>
              {parts ? (
                <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${t("rest")} ${money(parts.second)}`} className="flex-row items-baseline justify-between">
                  <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("rest")}</Text>
                  <Text className="text-[22px] font-semibold leading-[28px]" style={tabular}>
                    {money(parts.second)}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {method === "transfer" || (split && secondMethod === "transfer") ? (
            <View className="mt-inset">
              <Field label={t("reference")} value={reference} onChangeText={setReference} maxLength={120} />
            </View>
          ) : null}
        </ScrollView>
        <BottomBar>
          <View style={readable}>
            <ActionButton label={t("chargeAmount", { total: money(grand) })} busy={busy} disabled={!order.canPay} onPress={() => void submit()} />
          </View>
        </BottomBar>
      </View>
    </KeyboardAvoidingView>
  );
}
