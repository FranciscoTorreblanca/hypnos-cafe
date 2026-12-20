import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View, type TextInputInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "@/components/app/ActionButton";
import { Field } from "@/components/app/Field";
import { Text } from "@/components/ui/Text";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { signIn } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit() {
    if (!email.trim() || !password) {
      setProblem(t("signInMissing"));
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      // The app's screens replace this one as soon as the account's business is loaded.
      await signIn(email.trim(), password);
    } catch (error) {
      setBusy(false);
      const status = (error as { status?: number } | null)?.status;
      setProblem(status === 400 ? t("signInWrong") : t("signInFailed"));
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + space.margin }}
        {...keyboardScrollProps}
      >
        <View className="bg-primary px-margin pb-group" style={{ paddingTop: insets.top + space.hero }}>
          <View style={readable}>
            <Text
              accessibilityRole="header"
              className="text-[56px] font-bold leading-[66px] tracking-tighter text-primary-foreground"
            >
              Hypnos
            </Text>
            <Text className="text-[17px] leading-[22px] text-primary-foreground/80">{t("signInTagline")}</Text>
          </View>
        </View>
        <View className="gap-inset px-margin pt-group" style={readable}>
          <Field
            label={t("email")}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <Field
            ref={passwordRef}
            label={t("password")}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
          />
          {problem ? (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="text-[15px] leading-[20px] text-destructive">
              {problem}
            </Text>
          ) : null}
          <ActionButton label={t("signIn")} onPress={() => void submit()} busy={busy} className="mt-stack" />
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push("/forgot-password")}
            className="min-h-[44px] items-center justify-center rounded-control active:bg-secondary"
          >
            <Text className="text-[17px] leading-[22px] underline">{t("forgot")}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
