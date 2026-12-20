import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { Chip } from "@/components/app/Chip";
import { DeleteButton } from "@/components/app/DeleteButton";
import { Field } from "@/components/app/Field";
import { FieldLabel } from "@/components/app/FieldLabel";
import { FormScreen } from "@/components/app/FormScreen";
import { DateField } from "@/components/native/DateField";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Toggle } from "@/components/native/Toggle";
import { useToast } from "@/components/ui/Toast";
import { deleteBudgetFixed, saveBudgetFixed } from "@/lib/api.gen";
import { applyBudget, asSource, budgetStore, frequencyText, fromIsoDay, isoDay, type Source } from "@/lib/budget";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { pick, t } from "@/lib/i18n";
import { parseAmount } from "@/lib/money";
import { uuid } from "@/lib/uuid";

const FREQUENCIES = ["monthly", "weekly", "biweekly", "quarterly", "yearly", "daily", "one_time"] as const;
type Frequency = (typeof FREQUENCIES)[number];

const asFrequency = (value: string | undefined): Frequency => FREQUENCIES.find((f) => f === value) ?? "monthly";

export default function BudgetFixedScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ id?: string }>();
  const { data } = budgetStore.use();
  const editing = data?.fixed.find((row) => row.id === params.id) ?? null;
  const categories = data?.categories ?? [];

  const [name, setName] = useState(editing?.name ?? "");
  const [amountText, setAmountText] = useState(editing ? String(editing.amount) : "");
  const [frequency, setFrequency] = useState<Frequency>(asFrequency(editing?.frequency));
  const [source, setSource] = useState<Source>(editing ? asSource(editing.source) : "card");
  const [categoryId, setCategoryId] = useState<string | null>(editing?.categoryId ?? null);
  const [hasDue, setHasDue] = useState(Boolean(editing?.nextDue));
  const [due, setDue] = useState(() => fromIsoDay(editing?.nextDue));
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // A new fixed expense gets one id for this form, so a retry never creates it twice.
  const fixedId = useRef(editing?.id ?? uuid());
  const amount = parseAmount(amountText);
  const ready = name.trim().length > 0 && amount > 0;

  useEffect(() => {
    if (data === null) void budgetStore.refresh();
  }, [data]);

  async function submit() {
    if (busy || deleting || !ready) return;
    setBusy(true);
    try {
      const budget = await saveBudgetFixed({
        id: fixedId.current,
        name: name.trim(),
        amount,
        frequency,
        source,
        categoryId: categories.some((c) => c.id === categoryId) ? categoryId : null,
        nextDue: hasDue ? isoDay(due) : null,
      });
      if (!applyBudget(budget)) return;
      success();
      toast.show({ message: t("fixedSaved") });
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
      const budget = await deleteBudgetFixed({ id: editing.id });
      if (!applyBudget(budget)) return;
      toast.show({ message: t("fixedDeleted") });
      router.back();
    } catch (error) {
      setDeleting(false);
      toast.show({ message: errorText(error) });
    }
  }

  return (
    <FormScreen footer={<ActionButton label={t("save")} busy={busy} disabled={!ready || deleting} onPress={() => void submit()} />}>
      <Stack.Screen options={{ title: t(params.id ? "editFixed" : "newFixed") }} />
      <Field label={t("fixedName")} value={name} onChangeText={setName} maxLength={120} autoCapitalize="sentences" />
      <Field label={t("amount")} value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" placeholder="$0" />
      <View className="gap-stack">
        <FieldLabel>{t("frequency")}</FieldLabel>
        <View accessibilityRole="radiogroup" accessibilityLabel={t("frequency")} className="flex-row flex-wrap gap-stack">
          {FREQUENCIES.map((value) => (
            <Chip key={value} label={frequencyText(value)} selected={frequency === value} onPress={() => setFrequency(value)} />
          ))}
        </View>
      </View>
      <View className="gap-stack">
        <FieldLabel>{t("paidWith")}</FieldLabel>
        <SegmentedControl<Source>
          options={[
            { label: t("card"), value: "card" },
            { label: t("cash"), value: "cash" },
            { label: t("srcOther"), value: "other" },
          ]}
          value={source}
          onChange={setSource}
        />
      </View>
      {categories.length > 0 ? (
        <View className="gap-stack">
          <FieldLabel>{t("category")}</FieldLabel>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("category")} className="flex-row flex-wrap gap-stack">
            <Chip label={t("noCategoryChip")} selected={categoryId === null} onPress={() => setCategoryId(null)} />
            {categories.map((category) => (
              <Chip key={category.id} label={pick(category.name, category.nameEn)} selected={categoryId === category.id} onPress={() => setCategoryId(category.id)} />
            ))}
          </View>
        </View>
      ) : null}
      <View className="gap-stack">
        <Toggle label={t("hasNextDue")} value={hasDue} onChange={setHasDue} />
        {hasDue ? <DateField label={t("nextDue")} value={due} onChange={setDue} /> : null}
      </View>
      {editing ? <DeleteButton label={t("deleteFixed")} busy={deleting} onDelete={() => void remove()} /> : null}
    </FormScreen>
  );
}
