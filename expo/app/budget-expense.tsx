import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Chip } from "@/components/app/Chip";
import { Field } from "@/components/app/Field";
import { DateField } from "@/components/native/DateField";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { addBudgetExpense, deleteBudgetExpense } from "@/lib/api.gen";
import { applyBudget, asSource, budgetStore, fromIsoDay, paidOnDay, type Source } from "@/lib/budget";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { pick, t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { parseAmount } from "@/lib/money";
import { keyboardScrollProps } from "@/lib/motion";
import { space } from "@/lib/theme";
import { uuid } from "@/lib/uuid";

export default function BudgetExpenseScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ fixed?: string }>();
  const { data } = budgetStore.use();
  const fixed = data?.fixed.find((row) => row.id === params.fixed) ?? null;
  const categories = data?.categories ?? [];

  // Paying a fixed expense starts from what the business already said about it.
  const [amountText, setAmountText] = useState(fixed ? String(fixed.amount) : "");
  const [source, setSource] = useState<Source>(fixed ? asSource(fixed.source) : "card");
  const [categoryId, setCategoryId] = useState<string | null>(fixed?.categoryId ?? null);
  const [note, setNote] = useState(fixed?.name ?? "");
  const [paidDay, setPaidDay] = useState(() => fromIsoDay(null));
  const [busy, setBusy] = useState(false);
  // One id for this expense, so a retry after a lost answer never records it twice.
  const expenseId = useRef(uuid());
  const amount = parseAmount(amountText);
  const chosen = categories.find((category) => category.id === categoryId)?.id ?? categories[0]?.id ?? null;

  // Opened by a reload, the form has nothing to choose from until the budget is read.
  useEffect(() => {
    if (data === null) void budgetStore.refresh();
  }, [data]);

  async function undo(id: string) {
    try {
      const budget = await deleteBudgetExpense({ id });
      if (!applyBudget(budget)) return;
      toast.show({ message: t("expenseRemoved") });
    } catch (error) {
      toast.show({ message: errorText(error) });
    }
  }

  async function submit() {
    if (busy || amount <= 0 || !chosen) return;
    setBusy(true);
    const id = expenseId.current;
    try {
      const paidOn = paidOnDay(paidDay);
      const budget = await addBudgetExpense({ id, categoryId: chosen, amount, source, note: note.trim(), ...(fixed ? { fixedId: fixed.id } : {}), ...(paidOn ? { paidOn } : {}) });
      if (!applyBudget(budget)) return;
      success();
      // A payment of a fixed expense also moves its due date, so it is taken back in the web app.
      toast.show({ message: t("expenseSaved"), ...(fixed ? {} : { action: { label: t("undo"), onPress: () => void undo(id) } }) });
      router.back();
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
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
          <Field label={t("amount")} value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" placeholder="$0" />
          <View className="gap-stack">
            <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("paidWith")}</Text>
            <SegmentedControl<Source>
              options={[
                { label: t("card"), value: "card" },
                { label: t("cash"), value: "cash" },
                { label: t("srcOther"), value: "other" },
              ]}
              value={source}
              onChange={setSource}
            />
            {source === "cash" ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("cashLeavesTill")}</Text> : null}
          </View>
          {categories.length > 0 ? (
            <View className="gap-stack">
              <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("category")}</Text>
              <View accessibilityRole="radiogroup" accessibilityLabel={t("category")} className="flex-row flex-wrap gap-stack">
                {categories.map((category) => (
                  <Chip key={category.id} label={pick(category.name, category.nameEn)} selected={chosen === category.id} onPress={() => setCategoryId(category.id)} />
                ))}
              </View>
            </View>
          ) : null}
          {/* An expense is never dated after today: a later day reads as today. */}
          <DateField label={t("expenseDate")} value={paidDay} onChange={(day) => setPaidDay(day.getTime() > Date.now() ? fromIsoDay(null) : day)} />
          <Field label={t("expenseNote")} value={note} onChangeText={setNote} maxLength={200} placeholder={t("expenseNotePlaceholder")} />
        </ScrollView>
        <BottomBar>
          <View style={readable}>
            <ActionButton label={t("record")} busy={busy} disabled={amount <= 0 || !chosen} onPress={() => void submit()} />
          </View>
        </BottomBar>
      </View>
    </KeyboardAvoidingView>
  );
}
