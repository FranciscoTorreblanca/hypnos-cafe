import { useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "@/components/app/ActionButton";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createTable } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { tablesStore } from "@/lib/tables";
import { space } from "@/lib/theme";

export default function NewTableScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const value = name.trim();
    if (!value || busy) return;
    setBusy(true);
    try {
      await createTable({ name: value });
      await tablesStore.refresh();
      router.back();
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.margin, gap: space.item, ...readable }}
        {...keyboardScrollProps}
      >
        <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("tableName")}</Text>
        <Input
          autoFocus
          accessibilityLabel={t("tableName")}
          placeholder={t("tableNamePlaceholder")}
          value={name}
          onChangeText={setName}
          maxLength={40}
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
          className="min-h-[52px] text-[17px]"
        />
        <ActionButton label={t("createTable")} onPress={() => void submit()} busy={busy} disabled={!name.trim()} className="mt-stack" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
