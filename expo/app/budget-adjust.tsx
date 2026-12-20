import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { Field } from "@/components/app/Field";
import { FieldLabel } from "@/components/app/FieldLabel";
import { FormScreen } from "@/components/app/FormScreen";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { adjustBudgetBalance } from "@/lib/api.gen";
import { adjustmentPreview, applyBudget, budgetStore, signedMoney } from "@/lib/budget";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { money, parseAmount } from "@/lib/money";
import { uuid } from "@/lib/uuid";

type Balance = "cash" | "card";

export default function BudgetAdjustScreen() {
  const router = useRouter();
  const toast = useToast();
  const { data } = budgetStore.use();
  const [source, setSource] = useState<Balance>("cash");
  const [targetText, setTargetText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // One id for this adjustment, so a retry after a lost answer never adjusts twice.
  const adjustmentId = useRef(uuid());

  useEffect(() => {
    if (data === null) void budgetStore.refresh();
  }, [data]);

  const current = data ? (source === "cash" ? data.cash : data.card) : null;
  const target = parseAmount(targetText);
  const preview = current === null ? null : adjustmentPreview(current, targetText, target);
  const change = !preview ? "" : preview.kind === "same" ? t("adjustSame") : t(preview.kind === "up" ? "adjustUp" : "adjustDown", { amount: money(preview.delta) });
  const hint = [current === null ? "" : t("currentBalance", { amount: signedMoney(current) }), change].filter(Boolean).join(" ");

  async function submit() {
    if (busy || !preview || preview.kind === "same") return;
    setBusy(true);
    try {
      const budget = await adjustBudgetBalance({ id: adjustmentId.current, source, target, note: note.trim() });
      if (!applyBudget(budget)) return;
      success();
      toast.show({ message: t("balanceAdjusted") });
      router.back();
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
    }
  }

  return (
    <FormScreen footer={<ActionButton label={t("adjustBalance")} busy={busy} disabled={!preview || preview.kind === "same"} onPress={() => void submit()} />}>
      <View className="gap-stack">
        <FieldLabel>{t("balanceToAdjust")}</FieldLabel>
        <SegmentedControl<Balance>
          options={[
            { label: t("cash"), value: "cash" },
            { label: t("card"), value: "card" },
          ]}
          value={source}
          onChange={setSource}
        />
        {source === "cash" ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("adjustCashHint")}</Text> : null}
      </View>
      <Field label={t("countedAmount")} value={targetText} onChangeText={setTargetText} keyboardType="decimal-pad" placeholder="$0" hint={hint} />
      <Field label={t("adjustNote")} value={note} onChangeText={setNote} maxLength={200} />
    </FormScreen>
  );
}
