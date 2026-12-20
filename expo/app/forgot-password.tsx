import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "@/components/app/ActionButton";
import { Field } from "@/components/app/Field";
import { Text } from "@/components/ui/Text";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { requestPasswordReset } from "@/lib/session";
import { space } from "@/lib/theme";

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; problem: boolean } | null>(null);

  async function submit() {
    if (busy) return;
    if (!email.trim()) {
      setMessage({ text: t("emailMissing"), problem: true });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await requestPasswordReset(email.trim());
      setMessage({ text: t("resetSent"), problem: false });
    } catch {
      setMessage({ text: t("resetFailed"), problem: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.margin, gap: space.inset, ...readable }}
        {...keyboardScrollProps}
      >
        <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("resetBody")}</Text>
        <Field
          label={t("email")}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          returnKeyType="send"
          onSubmitEditing={() => void submit()}
        />
        {message ? (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className={message.problem ? "text-[15px] leading-[20px] text-destructive" : "text-[15px] leading-[20px]"}>
            {message.text}
          </Text>
        ) : null}
        <ActionButton label={t("sendLink")} busy={busy} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
