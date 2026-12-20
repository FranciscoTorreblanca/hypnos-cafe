import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { Line, SectionTitle } from "@/components/app/Line";
import { NavRow } from "@/components/app/NavRow";
import { Notice } from "@/components/app/Notice";
import { SkeletonRows } from "@/components/app/Skeleton";
import { StaffGate, useCanWork } from "@/components/app/StaffGate";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { t, whenText, type TextKey } from "@/lib/i18n";
import { ApiError } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { tillStore, type Till } from "@/lib/station";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const MOVEMENT: Record<string, TextKey> = { payment: "mv_payment", adjustment_in: "mv_adjustment_in", adjustment_out: "mv_adjustment_out" };
const METHOD: Record<string, TextKey> = { cash: "cash", card: "card", transfer: "transfer", delivery: "delivery" };

function signed(value: number): string {
  return `${value < 0 ? "−" : "+"}${money(Math.abs(value))}`;
}

function Summary({ till }: { till: Till }) {
  const router = useRouter();
  const { session } = till;
  return (
    <View>
      <View className="gap-inline px-margin pt-inset">
        <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("cashInTill")}</Text>
        <Text
          accessibilityLabel={`${t("cashInTill")} ${money(till.balance)}`}
          className="text-[56px] font-bold leading-[66px] tracking-tighter"
          style={tabular}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {money(till.balance)}
        </Text>
        <Text className="text-[15px] leading-[20px] text-muted-foreground">
          {session ? t("tillOpenSince", { time: whenText(session.openedAt) }) : t("tillClosed")}
        </Text>
      </View>
      {till.canAdjust || till.canManage ? (
        <View className="flex-row gap-item px-margin pt-group">
          {till.canAdjust ? (
            <View className="flex-1">
              <ActionButton label={t("movement")} accessibilityLabel={t("addMovement")} variant={till.canManage && !session ? "quiet" : "primary"} onPress={() => router.push("/till-move")} />
            </View>
          ) : null}
          {till.canManage ? (
            <View className="flex-1">
              {session ? (
                <ActionButton label={t("closeTill")} variant="quiet" onPress={() => router.push("/till-close")} />
              ) : (
                <ActionButton label={t("openTill")} onPress={() => router.push("/till-open")} />
              )}
            </View>
          ) : null}
        </View>
      ) : null}
      {session ? (
        <>
          <SectionTitle>{t("xCut")}</SectionTitle>
          <Line label={t("openingFloat")} value={money(session.openingFloat)} />
          <Line label={t("cashSales")} value={money(session.cashSales)} />
          <Line label={t("cashIn")} value={money(session.cashIn)} />
          <Line label={t("cashOut")} value={`−${money(session.cashOut)}`} />
          <Line label={t("expectedCash")} value={money(session.expectedCash)} strong />
          {session.methods.length > 0 ? (
            <>
              <SectionTitle>{t("shiftPayments")}</SectionTitle>
              {session.methods.map((m) => {
                const key = METHOD[m.method];
                return (
                  <Line
                    key={m.method}
                    label={key ? t(key) : m.method}
                    {...(m.tip > 0 ? { detail: `${t("tip")} ${money(m.tip)}` } : {})}
                    value={money(m.amount)}
                  />
                );
              })}
            </>
          ) : null}
        </>
      ) : null}
      <View className="pt-group">
        <NavRow icon="arrow.counterclockwise" label={t("pastCuts")} onPress={() => router.push("/more/till-sessions")} />
      </View>
      <SectionTitle>{t("movements")}</SectionTitle>
    </View>
  );
}

export default function TillScreen() {
  const usable = useCanWork();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const { data, error } = tillStore.use();
  const [pulling, setPulling] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (usable) void tillStore.refresh();
    }, [usable]),
  );

  if (!usable) return <StaffGate>{null}</StaffGate>;

  if (error instanceof ApiError && error.status === 403) {
    return <Notice title={t("till")} body={t("errForbidden")} />;
  }

  if (data === null) {
    return error ? (
      <Notice title={t("loadFailed")} body={t("errNetwork")}>
        <ActionButton label={t("retry")} onPress={() => void tillStore.refresh()} />
      </Notice>
    ) : (
      <View className="flex-1 bg-background" style={{ paddingTop: space.inset }}>
        <SkeletonRows />
      </View>
    );
  }

  return (
    <FlatList
      data={data.movements}
      keyExtractor={(movement) => movement.id}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: clearance + space.group, ...readable }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={c.mutedForeground}
          onRefresh={() => {
            setPulling(true);
            void tillStore.refresh().finally(() => setPulling(false));
          }}
        />
      }
      ListHeaderComponent={<Summary till={data} />}
      ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
      ListEmptyComponent={<Text className="px-margin text-[17px] leading-[22px] text-muted-foreground">{t("noMovements")}</Text>}
      renderItem={({ item: movement }) => {
        const kind = t(MOVEMENT[movement.type] ?? "mv_other");
        const title = movement.note || kind;
        const detail = [movement.note ? kind : null, whenText(movement.createdAt), movement.by].filter(Boolean).join(", ");
        return (
          <View
            accessible
            accessibilityLabel={`${title}, ${detail}, ${signed(movement.signedAmount)}`}
            className="min-h-[60px] flex-row items-center gap-item px-margin py-item"
          >
            <View className="flex-1 gap-inline">
              <Text className="text-[17px] leading-[22px]">{title}</Text>
              <Text className="text-[15px] leading-[20px] text-muted-foreground">{detail}</Text>
            </View>
            <Text className={cn("text-[17px] font-semibold leading-[22px]", movement.signedAmount < 0 && "text-destructive")} style={tabular}>
              {signed(movement.signedAmount)}
            </Text>
          </View>
        );
      }}
    />
  );
}
