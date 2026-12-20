import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Chip } from "@/components/app/Chip";
import { Field } from "@/components/app/Field";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { addTillMovement } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { pick, t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { parseAmount } from "@/lib/money";
import { keyboardScrollProps } from "@/lib/motion";
import { tillStore } from "@/lib/station";
import { space } from "@/lib/theme";
import { uuid } from "@/lib/uuid";

type Direction = "out" | "in";

export default function TillMoveScreen() {
  const router = useRouter();
  const toast = useToast();
  const { data } = tillStore.use();
  const [direction, setDirection] = useState<Direction>("out");
  const [amountText, setAmountText] = useState("");
  const [note, setNote] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One id for this movement, so a retry after a lost answer never moves the cash twice.
  const movementId = useRef(uuid());
  const amount = parseAmount(amountText);
  const categories = data?.categories ?? [];

  async function submit() {
    if (busy || amount <= 0 || !note.trim()) return;
    setBusy(true);
    try {
      const till = await addTillMovement({ id: movementId.current, direction, amount, note: note.trim(), ...(direction === "out" && categoryId ? { categoryId } : {}) });
      tillStore.mutate(() => till);
      success();
      toast.show({ message: t("movementSaved") });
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
          <SegmentedControl<Direction>
            options={[
              { label: t("moveOut"), value: "out" },
              { label: t("moveIn"), value: "in" },
            ]}
            value={direction}
            onChange={(next) => {
              setDirection(next);
              if (next === "in") setCategoryId(null);
            }}
          />
          <Field label={t("amount")} value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" placeholder="$0" />
          <Field label={t("reason")} value={note} onChangeText={setNote} maxLength={200} placeholder={t("reasonPlaceholder")} />
          {direction === "out" && categories.length > 0 ? (
            <View className="gap-stack">
              <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("category")}</Text>
              <View accessibilityRole="radiogroup" accessibilityLabel={t("category")} className="flex-row flex-wrap gap-stack">
                <Chip label={t("noCategory")} selected={categoryId === null} onPress={() => setCategoryId(null)} />
                {categories.map((category) => (
                  <Chip
                    key={category.id}
                    label={pick(category.name, category.nameEn)}
                    selected={categoryId === category.id}
                    onPress={() => setCategoryId(category.id)}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>
        <BottomBar>
          <View style={readable}>
            <ActionButton label={t("record")} busy={busy} disabled={amount <= 0 || !note.trim()} onPress={() => void submit()} />
          </View>
        </BottomBar>
      </View>
    </KeyboardAvoidingView>
  );
}
