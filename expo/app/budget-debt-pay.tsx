import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { Field } from "@/components/app/Field";
import { FieldLabel } from "@/components/app/FieldLabel";
import { FormScreen } from "@/components/app/FormScreen";
import { Notice } from "@/components/app/Notice";
import { SkeletonRows } from "@/components/app/Skeleton";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Toggle } from "@/components/native/Toggle";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { payBudgetDebt } from "@/lib/api.gen";
import { applyBudget, applyDebts, asSource, budgetStore, debtsStore, dueText, type Source } from "@/lib/budget";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { money, parseAmount } from "@/lib/money";
import { tabular } from "@/lib/text";
import { cn } from "@/lib/utils";
import { uuid } from "@/lib/uuid";

export default function BudgetDebtPayScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string }>();
  const { data, error } = debtsStore.use();
  const debt = [...(data?.pending ?? []), ...(data?.settled ?? [])].find((row) => row.id === params.id) ?? null;

  const [amountText, setAmountText] = useState<string | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [asExpense, setAsExpense] = useState(true);
  const [busy, setBusy] = useState(false);
  // One id for this payment, so a retry after a lost answer never counts it twice.
  const paymentId = useRef(uuid());

  useEffect(() => {
    if (data === null) void debtsStore.refresh();
  }, [data]);

  if (!debt) {
    if (data === null && !error) {
      return (
        <View className="flex-1 bg-background pt-inset">
          <SkeletonRows />
        </View>
      );
    }
    return (
      <Notice title={t("loadFailed")} body={t("errNetwork")}>
        <ActionButton label={t("retry")} onPress={() => void debtsStore.refresh()} />
      </Notice>
    );
  }

  // The form starts from what is owed and how the business said it would pay.
  const shownAmount = amountText ?? String(debt.outstanding);
  const paidWith = source ?? asSource(debt.source);
  const amount = parseAmount(shownAmount);
  const late = debt.tone === "overdue";
  const when = debt.settled ? t("debtIsSettled") : dueText(debt.daysUntilDue);

  async function submit() {
    if (busy || !debt || debt.settled || amount <= 0) return;
    setBusy(true);
    try {
      const answer = await payBudgetDebt({ id: paymentId.current, debtId: debt.id, amount, source: paidWith, asExpense });
      const current = applyDebts(answer.debts);
      // Opened by a link, Budget may not be on screen yet; its next visit reads the new balances.
      if (budgetStore.get().data) applyBudget(answer.budget);
      if (!current) return;
      success();
      toast.show({ message: t("debtPaid") });
      router.back();
    } catch (failure) {
      setBusy(false);
      toast.show({ message: errorText(failure) });
    }
  }

  return (
    <FormScreen
      footer={
        debt.settled ? (
          <ActionButton label={t("editDebt")} variant="quiet" onPress={() => router.push({ pathname: "/budget-debt", params: { id: debt.id } })} />
        ) : (
          <>
            <ActionButton label={t("payDebt")} busy={busy} disabled={amount <= 0} onPress={() => void submit()} />
            <ActionButton label={t("editDebt")} variant="quiet" disabled={busy} onPress={() => router.push({ pathname: "/budget-debt", params: { id: debt.id } })} />
          </>
        )
      }
    >
      <View className="gap-inline">
        <Text className="text-[15px] leading-[20px] text-muted-foreground">{[debt.provider, debt.description].filter(Boolean).join(" · ")}</Text>
        <Text
          accessibilityLabel={`${t("owed")} ${money(debt.outstanding)}`}
          className="text-[44px] font-bold leading-[52px] tracking-tighter"
          style={tabular}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {money(debt.outstanding)}
        </Text>
        <Text className={cn("text-[15px] leading-[20px]", late ? "font-semibold text-destructive" : "text-muted-foreground")}>{when}</Text>
        {debt.paid > 0 ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("paidOf", { paid: money(debt.paid), amount: money(debt.amount) })}</Text> : null}
        {debt.notes ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{debt.notes}</Text> : null}
      </View>
      {debt.settled ? null : (
        <>
          <Field label={t("amount")} value={shownAmount} onChangeText={setAmountText} keyboardType="decimal-pad" placeholder="$0" />
          <View className="gap-stack">
            <FieldLabel>{t("paidWith")}</FieldLabel>
            <SegmentedControl<Source>
              options={[
                { label: t("cash"), value: "cash" },
                { label: t("card"), value: "card" },
                { label: t("srcOther"), value: "other" },
              ]}
              value={paidWith}
              onChange={setSource}
            />
          </View>
          <View className="gap-stack">
            <Toggle label={t("payAsExpense")} detail={t("payAsExpenseDetail")} value={asExpense} onChange={setAsExpense} />
            {asExpense ? (
              paidWith === "cash" ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("cashLeavesTill")}</Text> : null
            ) : (
              <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("payNotExpenseHint")}</Text>
            )}
          </View>
        </>
      )}
    </FormScreen>
  );
}
