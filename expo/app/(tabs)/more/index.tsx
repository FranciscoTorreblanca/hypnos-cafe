import { useRouter } from "expo-router";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useTabBarClearance } from "@/components/floating-tab-bar";

import { ActionButton } from "@/components/app/ActionButton";
import { NavRow } from "@/components/app/NavRow";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { errorText } from "@/lib/errors";
import { t, type TextKey } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { signOut, switchBusiness, useAppSession, type AppSession } from "@/lib/session";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

const SECTIONS: { path: "/more/kitchen" | "/more/till" | "/more/budget" | "/more/history" | "/more/schedule"; icon: SFSymbol; label: TextKey; shown: (s: AppSession) => boolean }[] = [
  { path: "/more/kitchen", icon: "flame", label: "kitchen", shown: (s) => s.features.kitchen },
  { path: "/more/till", icon: "banknote", label: "till", shown: (s) => s.canUseTill },
  { path: "/more/budget", icon: "chart.pie", label: "budget", shown: (s) => s.isAdmin },
  { path: "/more/history", icon: "arrow.counterclockwise", label: "history", shown: (s) => s.isAdmin },
  { path: "/more/schedule", icon: "calendar", label: "schedule", shown: () => true },
];

export default function AccountScreen() {
  const state = useAppSession();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const toast = useToast();
  const router = useRouter();
  const [switching, setSwitching] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  if (state.status !== "ready") return null;
  const { session } = state;

  // The web app's own order: the stations first, then the records.
  const rows = SECTIONS.filter((row) => row.shown(session));

  async function choose(businessId: string) {
    if (businessId === session.currentBusinessId || switching) return;
    setSwitching(businessId);
    try {
      await switchBusiness(businessId);
    } catch (error) {
      toast.show({ message: errorText(error) });
    } finally {
      setSwitching(null);
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingTop: space.inset, paddingBottom: clearance + space.group, ...readable }}
    >
      <View className="gap-inline px-margin">
        <Text accessibilityRole="header" className="text-[28px] font-bold leading-[34px] tracking-tight">
          {session.fullName || session.email}
        </Text>
        {session.fullName ? <Text className="text-[17px] leading-[22px] text-muted-foreground">{session.email}</Text> : null}
      </View>

      {session.isStaff && session.currentBusinessId ? (
        <View className="mt-group">
          {rows.map((row, i) => (
            <View key={row.path}>
              {i > 0 ? <View className="ml-margin h-hairline bg-border" /> : null}
              <NavRow icon={row.icon} label={t(row.label)} onPress={() => router.push(row.path)} />
            </View>
          ))}
        </View>
      ) : null}

      {session.businesses.length > 1 ? (
        <View className="mt-group" accessibilityRole="radiogroup" accessibilityLabel={t("business")}>
          <Text className="px-margin pb-stack text-[15px] font-semibold leading-[20px] text-muted-foreground">{t("business")}</Text>
          {session.businesses.map((business, i) => {
            const selected = business.id === (switching ?? session.currentBusinessId);
            return (
              <View key={business.id}>
                {i > 0 ? <View className="ml-margin h-hairline bg-border" /> : null}
                <Pressable
                  accessibilityRole="radio"
                  accessibilityLabel={business.name}
                  accessibilityState={{ selected, checked: selected }}
                  onPress={() => void choose(business.id)}
                  className="min-h-[52px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
                >
                  <Text className="flex-1 text-[17px] leading-[22px]">{business.name}</Text>
                  {selected ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={c.foreground} /> : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}

      <View className="mt-group px-margin">
        <ActionButton
          label={t("signOut")}
          variant="quiet"
          busy={leaving}
          onPress={() => {
            setLeaving(true);
            void signOut();
          }}
        />
      </View>
    </ScrollView>
  );
}
