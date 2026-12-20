import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "@/components/app/ActionButton";
import { Field } from "@/components/app/Field";
import { SegmentedControl } from "@/components/native/SegmentedControl";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { cancelOrder } from "@/lib/api.gen";
import { deliveryStore } from "@/lib/delivery";
import { errorText } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { space } from "@/lib/theme";

type Side = "platform" | "internal";

export default function CancelDeliveryScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [side, setSide] = useState<Side>("platform");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!reason.trim() || busy) return;
    setBusy(true);
    try {
      // The reason says who cancelled, the way the web app records it.
      const prefix = t(side === "platform" ? "cancelledByPlatform" : "cancelledInternally");
      await cancelOrder({ orderId: params.id, reason: `[${prefix}] ${reason.trim()}`.slice(0, 300) });
      await deliveryStore.refresh();
      toast.show({ message: t("cancelled") });
      router.dismissTo("/delivery");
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
        contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.margin, gap: space.inset, ...readable }}
        {...keyboardScrollProps}
      >
        <View className="gap-stack">
          <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("cancelSide")}</Text>
          <SegmentedControl<Side>
            options={[
              { label: t("byPlatform"), value: "platform" },
              { label: t("byUs"), value: "internal" },
            ]}
            value={side}
            onChange={setSide}
          />
        </View>
        <Field multiline label={t("cancelWhy")} placeholder={t("cancelPlaceholder")} value={reason} onChangeText={setReason} maxLength={260} textAlignVertical="top" className="min-h-[96px]" />
        <ActionButton label={t("cancelOrder")} variant="destructive" busy={busy} disabled={!reason.trim()} onPress={() => void submit()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
