import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Field } from "@/components/app/Field";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { transferBudgetBalance } from "@/lib/api.gen";
import { applyBudget, budgetStore } from "@/lib/budget";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money, parseAmount } from "@/lib/money";
import { keyboardScrollProps } from "@/lib/motion";
import { space } from "@/lib/theme";
import { uuid } from "@/lib/uuid";

type From = "cash" | "card";

export default function BudgetTransferScreen() {
  const router = useRouter();
  const toast = useToast();
  const { data } = budgetStore.use();
  const [from, setFrom] = useState<From>("cash");
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // One id for this transfer, so a retry after a lost answer never moves the money twice.
  const transferId = useRef(uuid());
  const amount = parseAmount(amountText);

  useEffect(() => {
    if (data === null) void budgetStore.refresh();
  }, [data]);

  async function submit() {
    if (busy || amount <= 0) return;
    setBusy(true);
    try {
      const budget = await transferBudgetBalance({ id: transferId.current, from, amount, note: note.trim() });
      if (!applyBudget(budget)) return;
      success();
      toast.show({ message: t("transferDone") });
      router.back();
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
    }
  }

  const available = data ? t("availableIn", { amount: money(from === "cash" ? data.cash : data.card) }) : "";
  const hint = [available, t(from === "cash" ? "transferOutHint" : "transferInHint")].filter(Boolean).join(" ");

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View className="flex-1 bg-background">
        <ScrollView
          className="flex-1"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ padding: space.margin, paddingBottom: space.group, gap: space.inset, ...readable }}
          {...keyboardScrollProps}
        >
          <View className="gap-stack">
            <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("transferDirection")}</Text>
            <SegmentedControl<From>
              options={[
                { label: t("cashToCard"), value: "cash" },
                { label: t("cardToCash"), value: "card" },
              ]}
              value={from}
              onChange={setFrom}
            />
          </View>
          <Field label={t("amount")} value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" placeholder="$0" hint={hint} />
          <Field label={t("transferNoteOptional")} value={note} onChangeText={setNote} maxLength={200} />
        </ScrollView>
        <BottomBar>
          <View style={readable}>
            <ActionButton label={t("transferMoney")} busy={busy} disabled={amount <= 0} onPress={() => void submit()} />
          </View>
        </BottomBar>
      </View>
    </KeyboardAvoidingView>
  );
}
