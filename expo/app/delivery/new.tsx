import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Chip } from "@/components/app/Chip";
import { Field } from "@/components/app/Field";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { createDeliveryOrder } from "@/lib/api.gen";
import { applyDelivery, deliveryStore } from "@/lib/delivery";
import { errorText } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { space } from "@/lib/theme";
import { uuid } from "@/lib/uuid";

export default function NewDeliveryScreen() {
  const router = useRouter();
  const toast = useToast();
  const { data } = deliveryStore.use();
  const platforms = data?.platforms ?? [];
  const [platformId, setPlatformId] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  // One id for this order, so a retry after a lost answer never opens it twice.
  const orderId = useRef(uuid());
  const chosen = platforms.find((p) => p.id === platformId) ?? platforms[0] ?? null;

  useEffect(() => {
    if (data === null) void deliveryStore.refresh();
  }, [data]);

  async function submit() {
    if (!chosen || busy) return;
    setBusy(true);
    try {
      applyDelivery(await createDeliveryOrder({ id: orderId.current, platformId: chosen.id, externalRef: reference.trim() }));
      // Straight to the new order, where its products are added.
      router.replace({ pathname: "/delivery/[id]", params: { id: orderId.current } });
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
          <View className="gap-stack">
            <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("platform")}</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel={t("platform")} className="flex-row flex-wrap gap-stack">
              {platforms.map((p) => (
                <Chip key={p.id} label={p.name} selected={chosen?.id === p.id} onPress={() => setPlatformId(p.id)} />
              ))}
            </View>
            {chosen ? (
              <Text className="text-[13px] leading-[18px] text-muted-foreground">{t("platformCommission", { name: chosen.name, pct: chosen.commissionPct })}</Text>
            ) : data ? (
              <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("noPlatformsBody")}</Text>
            ) : null}
          </View>
          <Field label={t("externalRef")} value={reference} onChangeText={setReference} maxLength={80} autoCapitalize="characters" autoCorrect={false} placeholder="RAPPI-12345" />
        </ScrollView>
        <BottomBar>
          <View style={readable}>
            <ActionButton label={t("createOrder")} busy={busy} disabled={!chosen} onPress={() => void submit()} />
          </View>
        </BottomBar>
      </View>
    </KeyboardAvoidingView>
  );
}
