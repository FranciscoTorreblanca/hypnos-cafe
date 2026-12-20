import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, Share, useWindowDimensions, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

import { ActionButton } from "@/components/app/ActionButton";
import { SkeletonRows } from "@/components/app/Skeleton";
import { StaffGate } from "@/components/app/StaffGate";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getWifi } from "@/lib/api.gen";
import { t } from "@/lib/i18n";
import { readable, READABLE_WIDTH } from "@/lib/layout";
import { useAppSession } from "@/lib/session";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/useLoad";
import { maskPassword, shareText, wifiPayload } from "@/lib/wifi";

function Wifi() {
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const session = useAppSession();
  const businessId = session.status === "ready" ? session.session.currentBusinessId : null;
  const [revealedFor, setRevealedFor] = useState<string | null>(null);
  const revealed = businessId !== null && revealedFor === businessId;
  const { data, failed, reload } = useLoad(`wifi:${businessId}`, () => getWifi());
  // As large as the screen allows: a guest scans it from across the counter.
  const size = Math.min(Math.min(width, READABLE_WIDTH) - space.margin * 2 - space.inset * 2, 300);

  async function share() {
    if (!data) return;
    try {
      await Share.share({ message: shareText(t("wifiShareText"), t("wifiNetwork"), data.ssid, t("password"), data.password) });
    } catch {
      toast.show({ message: t("shareFailed") });
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: space.inset, paddingBottom: clearance + space.group, ...readable }}
    >
      {data === null ? (
        failed ? (
          <View className="gap-item px-margin pt-group">
            <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("loadFailed")}</Text>
            <ActionButton label={t("retry")} onPress={() => void reload()} />
          </View>
        ) : (
          <SkeletonRows />
        )
      ) : !data.ssid ? (
        <View className="gap-stack px-margin pt-group">
          <Text accessibilityRole="header" className="text-[22px] font-bold leading-[28px] tracking-tight">
            {t("wifiNone")}
          </Text>
          <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("wifiNoneHint")}</Text>
        </View>
      ) : (
        <>
          <View className="items-center gap-item px-margin">
            {/* A code is read dark on light in either appearance. */}
            <View accessible accessibilityRole="image" accessibilityLabel={t("wifiQr", { ssid: data.ssid })} className="rounded-3xl bg-white p-inset dark:bg-white">
              <QRCode value={wifiPayload(data.ssid, data.password)} size={size} />
            </View>
            <Text className="text-center text-[15px] leading-[20px] text-muted-foreground">{t("wifiScan")}</Text>
          </View>

          <View className="pt-group">
            <View accessible accessibilityLabel={`${t("wifiNetwork")}, ${data.ssid}`} className="min-h-[60px] justify-center gap-inline px-margin py-stack">
              <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("wifiNetwork")}</Text>
              <Text selectable className="text-[22px] font-bold leading-[28px] tracking-tight">
                {data.ssid}
              </Text>
            </View>
            <View className="ml-margin h-hairline bg-border" />
            {data.password ? (
              <View className="min-h-[60px] flex-row items-center gap-item py-stack pl-margin pr-stack">
                <View className="flex-1 gap-inline">
                  <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("password")}</Text>
                  <Text selectable={revealed} accessibilityLabel={revealed ? data.password : t("password")} className="text-[22px] font-bold leading-[28px] tracking-tight">
                    {revealed ? data.password : maskPassword(data.password)}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(revealed ? "hidePassword" : "showPassword")}
                  onPress={() => setRevealedFor(revealed ? null : businessId)}
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:bg-secondary"
                >
                  <SymbolView {...symbolProps(revealed ? "eye.slash" : "eye")} size={22} tintColor={c.foreground} />
                </Pressable>
              </View>
            ) : (
              <View className="min-h-[52px] justify-center px-margin py-stack">
                <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("wifiOpen")}</Text>
              </View>
            )}
          </View>

          <View className="px-margin pt-group">
            <ActionButton label={t("wifiShare")} onPress={() => void share()} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

export default function WifiScreen() {
  return (
    <StaffGate>
      <Wifi />
    </StaffGate>
  );
}
