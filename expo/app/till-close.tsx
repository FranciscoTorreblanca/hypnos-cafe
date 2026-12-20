import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Field } from "@/components/app/Field";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { closeTill } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money, parseAmount } from "@/lib/money";
import { keyboardScrollProps } from "@/lib/motion";
import { tillStore } from "@/lib/station";
import { tabular } from "@/lib/text";
import { space } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function TillCloseScreen() {
  const router = useRouter();
  const toast = useToast();
  const { data } = tillStore.use();
  const [countedText, setCountedText] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const session = data?.session ?? null;

  if (!session) return <View className="flex-1 bg-background" />;

  const typed = countedText.trim().length > 0;
  const counted = parseAmount(countedText);
  const difference = Math.round((counted - session.expectedCash) * 100) / 100;
  const verdict = difference === 0 ? t("balanced") : difference > 0 ? t("over") : t("missing");

  async function submit() {
    if (!session || busy || !typed) return;
    setBusy(true);
    try {
      const result = await closeTill({ sessionId: session.id, counted, ...(notes.trim() ? { notes: notes.trim() } : {}) });
      success();
      toast.show({ message: t("tillClosedToast", { diff: money(result.difference) }) });
      void tillStore.refresh();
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
          <View accessible accessibilityLabel={`${t("expectedCash")} ${money(session.expectedCash)}`} className="gap-inline">
            <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("expectedCash")}</Text>
            <Text className="text-[34px] font-bold leading-[41px] tracking-tight" style={tabular}>
              {money(session.expectedCash)}
            </Text>
          </View>
          <Field
            label={t("counted")}
            hint={t("countedHint")}
            value={countedText}
            onChangeText={setCountedText}
            keyboardType="decimal-pad"
            placeholder="$0"
          />
          {typed ? (
            <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`${verdict} ${difference === 0 ? "" : money(Math.abs(difference))}`} className="flex-row items-baseline justify-between">
              <Text className="text-[17px] leading-[22px] text-muted-foreground">{verdict}</Text>
              {difference === 0 ? null : (
                <Text className={cn("text-[22px] font-semibold leading-[28px]", difference < 0 && "text-destructive")} style={tabular}>
                  {money(Math.abs(difference))}
                </Text>
              )}
            </View>
          ) : null}
          <Field label={t("notesOptional")} value={notes} onChangeText={setNotes} maxLength={300} />
          <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("closeWarning")}</Text>
        </ScrollView>
        <BottomBar>
          <View style={readable}>
            <ActionButton label={t("closeTill")} variant="destructive" busy={busy} disabled={!typed} onPress={() => void submit()} />
          </View>
        </BottomBar>
      </View>
    </KeyboardAvoidingView>
  );
}
