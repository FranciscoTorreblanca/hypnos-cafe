import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Field } from "@/components/app/Field";
import { useToast } from "@/components/ui/Toast";
import { openTill } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { parseAmount } from "@/lib/money";
import { keyboardScrollProps } from "@/lib/motion";
import { tillStore } from "@/lib/station";
import { space } from "@/lib/theme";
import { uuid } from "@/lib/uuid";

export default function TillOpenScreen() {
  const router = useRouter();
  const toast = useToast();
  const [floatText, setFloatText] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const sessionId = useRef(uuid());

  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      const till = await openTill({ id: sessionId.current, openingFloat: parseAmount(floatText), ...(notes.trim() ? { notes: notes.trim() } : {}) });
      tillStore.mutate(() => till);
      success();
      toast.show({ message: t("tillOpened") });
      router.back();
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
      void tillStore.refresh();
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
          <Field
            label={t("openingFloat")}
            hint={t("openingFloatHint")}
            value={floatText}
            onChangeText={setFloatText}
            keyboardType="decimal-pad"
            placeholder="$0"
          />
          <Field label={t("notesOptional")} value={notes} onChangeText={setNotes} maxLength={300} />
        </ScrollView>
        <BottomBar>
          <View style={readable}>
            <ActionButton label={t("openTill")} busy={busy} onPress={() => void submit()} />
          </View>
        </BottomBar>
      </View>
    </KeyboardAvoidingView>
  );
}
