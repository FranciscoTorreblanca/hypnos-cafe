import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { payOrder } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { success, tick } from "@/lib/haptics";
import { t, tableTitle } from "@/lib/i18n";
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

  if (!order || !table) return <View className="flex-1 bg-background" />;

  const due = order.total;
  // Suggested tips are whole pesos, as on the web app.
  const tip = tipPct === null ? parseAmount(tipText) : Math.round((due * tipPct) / 100);
  const grand = Math.round((due + tip) * 100) / 100;
  const cashIn = parseAmount(received);
  const label = tableTitle(table.label);
  const wasSub = table.order?.id !== order.id;

  async function submit() {
    if (!order || busy) return;
    setBusy(true);
    try {
      await payOrder({
        orderId: order.id,
        parts: [{ id: paymentId.current, method, amount: due, tip, ...(method === "transfer" && reference.trim() ? { reference: reference.trim() } : {}) }],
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

          <Text className="mt-group pb-item text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("tip")}</Text>
          <View className="flex-row flex-wrap gap-stack">
            {TIPS.map((pct) => {
              const selected = tipPct === pct;
              return (
                <Pressable
                  key={pct}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    tick();
                    setTipPct(pct);
                    setTipText("");
                  }}
                  className={cn("min-h-[44px] items-center justify-center rounded-full px-4", selected ? "bg-primary" : "bg-secondary active:bg-secondary/70")}
                >
                  <Text className={cn("text-[15px] font-medium", selected ? "text-primary-foreground" : "text-foreground")}>
                    {pct === 0 ? t("noTip") : `${pct}%`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Input
            accessibilityLabel={t("otherTip")}
            placeholder={t("otherTip")}
            value={tipText}
            onChangeText={(text) => {
              setTipText(text);
              setTipPct(text.trim() ? null : 0);
            }}
            keyboardType="decimal-pad"
            className="mt-item text-[17px]"
          />

          <Text className="mt-group pb-item text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("method")}</Text>
          <SegmentedControl<Method>
            options={[
              { label: t("cash"), value: "cash" },
              { label: t("card"), value: "card" },
              { label: t("transfer"), value: "transfer" },
            ]}
            value={method}
            onChange={setMethod}
          />
          {method === "cash" ? (
            <View className="mt-item gap-stack">
              <Input
                accessibilityLabel={t("received")}
                placeholder={t("received")}
                value={received}
                onChangeText={setReceived}
                keyboardType="decimal-pad"
                className="text-[17px]"
              />
              {cashIn > 0 ? (
                <View className="flex-row items-baseline justify-between">
                  <Text className="text-[17px] leading-[22px] text-muted-foreground">{cashIn >= grand ? t("change") : t("missing")}</Text>
                  <Text className={cn("text-[22px] font-semibold leading-[28px]", cashIn < grand && "text-destructive")} style={tabular}>
                    {money(Math.abs(cashIn - grand))}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {method === "transfer" ? (
            <Input
              accessibilityLabel={t("reference")}
              placeholder={t("reference")}
              value={reference}
              onChangeText={setReference}
              maxLength={120}
              className="mt-item text-[17px]"
            />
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
