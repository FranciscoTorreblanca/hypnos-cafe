import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { DeleteButton } from "@/components/app/DeleteButton";
import { Field } from "@/components/app/Field";
import { FieldLabel } from "@/components/app/FieldLabel";
import { FormScreen } from "@/components/app/FormScreen";
import { DateField } from "@/components/native/DateField";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Toggle } from "@/components/native/Toggle";
import { useToast } from "@/components/ui/Toast";
import { deleteBudgetDebt, saveBudgetDebt } from "@/lib/api.gen";
import { applyDebts, asSource, debtsStore, fromIsoDay, isoDay, type Source } from "@/lib/budget";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { parseAmount } from "@/lib/money";
import { uuid } from "@/lib/uuid";

export default function BudgetDebtScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string }>();
  const { data } = debtsStore.use();
  const editing = [...(data?.pending ?? []), ...(data?.settled ?? [])].find((debt) => debt.id === params.id) ?? null;

  const [provider, setProvider] = useState(editing?.provider ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [amountText, setAmountText] = useState(editing ? String(editing.amount) : "");
  const [source, setSource] = useState<Source>(editing ? asSource(editing.source) : "cash");
  const [hasDue, setHasDue] = useState(Boolean(editing?.dueOn));
  const [due, setDue] = useState(() => fromIsoDay(editing?.dueOn));
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // A new debt gets one id for this form, so a retry never creates it twice.
  const debtId = useRef(editing?.id ?? uuid());
  const amount = parseAmount(amountText);
  const ready = provider.trim().length > 0 && amount > 0;

  useEffect(() => {
    if (data === null) void debtsStore.refresh();
  }, [data]);

  async function submit() {
    if (busy || deleting || !ready) return;
    setBusy(true);
    try {
      const debts = await saveBudgetDebt({
        id: debtId.current,
        provider: provider.trim(),
        description: description.trim(),
        amount,
        dueOn: hasDue ? isoDay(due) : null,
        source,
        notes: notes.trim(),
      });
      if (!applyDebts(debts)) return;
      success();
      toast.show({ message: t("debtSaved") });
      router.back();
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
    }
  }

  async function remove() {
    if (busy || deleting || !editing) return;
    setDeleting(true);
    try {
      const debts = await deleteBudgetDebt({ id: editing.id });
      if (!applyDebts(debts)) return;
      toast.show({ message: t("debtDeleted") });
      // Back past the payment screen of the debt that no longer exists.
      router.dismissTo("/more/budget-debts");
    } catch (error) {
      setDeleting(false);
      toast.show({ message: errorText(error) });
    }
  }

  return (
    <FormScreen footer={<ActionButton label={t("save")} busy={busy} disabled={!ready || deleting} onPress={() => void submit()} />}>
      <Stack.Screen options={{ title: t(params.id ? "editDebt" : "newDebt") }} />
      <Field label={t("provider")} value={provider} onChangeText={setProvider} maxLength={120} autoCapitalize="words" />
      <Field label={t("conceptOptional")} value={description} onChangeText={setDescription} maxLength={200} />
      <Field label={t("amount")} value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" placeholder="$0" />
      <View className="gap-stack">
        <Toggle label={t("hasDueDate")} value={hasDue} onChange={setHasDue} />
        {hasDue ? <DateField label={t("dueDate")} value={due} onChange={setDue} /> : null}
      </View>
      <View className="gap-stack">
        <FieldLabel>{t("expectedSource")}</FieldLabel>
        <SegmentedControl<Source>
          options={[
            { label: t("cash"), value: "cash" },
            { label: t("card"), value: "card" },
            { label: t("srcOther"), value: "other" },
          ]}
          value={source}
          onChange={setSource}
        />
      </View>
      <Field label={t("notesOptional")} value={notes} onChangeText={setNotes} maxLength={500} multiline />
      {editing ? <DeleteButton label={t("deleteDebt")} busy={deleting} onDelete={() => void remove()} /> : null}
    </FormScreen>
  );
}
