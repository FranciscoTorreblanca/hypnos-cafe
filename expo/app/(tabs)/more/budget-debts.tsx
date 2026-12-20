import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { SectionTitle } from "@/components/app/Line";
import { Notice } from "@/components/app/Notice";
import { SkeletonRows } from "@/components/app/Skeleton";
import { StatGrid } from "@/components/app/StatTile";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { ApiError } from "@/lib/api.gen";
import { debtsStore, dueText, type Debt } from "@/lib/budget";
import { t } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Row = { kind: "debt"; debt: Debt } | { kind: "title"; id: string; label: string };

export default function BudgetDebtsScreen() {
  const router = useRouter();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const { data, error } = debtsStore.use();
  const [pulling, setPulling] = useState(false);
  const [showSettled, setShowSettled] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void debtsStore.refresh();
    }, []),
  );

  if (error instanceof ApiError && error.status === 403) {
    return <Notice title={t("debts")} body={t("errForbidden")} />;
  }

  if (data === null) {
    return error ? (
      <Notice title={t("loadFailed")} body={t("errNetwork")}>
        <ActionButton label={t("retry")} onPress={() => void debtsStore.refresh()} />
      </Notice>
    ) : (
      <View className="flex-1 bg-background" style={{ paddingTop: space.inset }}>
        <SkeletonRows />
      </View>
    );
  }

  const rows: Row[] = [
    ...data.pending.map((debt): Row => ({ kind: "debt", debt })),
    ...(showSettled && data.settled.length > 0 ? [{ kind: "title", id: "settled", label: t("settledDebts") } satisfies Row, ...data.settled.map((debt): Row => ({ kind: "debt", debt }))] : []),
  ];

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => (row.kind === "debt" ? row.debt.id : row.id)}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1, paddingTop: space.inset, paddingBottom: clearance + space.group, ...readable }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={c.mutedForeground}
          onRefresh={() => {
            setPulling(true);
            void debtsStore.refresh().finally(() => setPulling(false));
          }}
        />
      }
      ListHeaderComponent={
        <View className="gap-group pb-inset">
          <StatGrid
            tiles={[
              { label: t("debtTotal"), value: money(data.total) },
              { label: t("debtOverdue"), value: money(data.overdue) },
            ]}
          />
          <View className="px-margin">
            <ActionButton label={t("newDebt")} onPress={() => router.push("/budget-debt")} />
          </View>
          {data.pending.length === 0 ? <Text className="px-margin text-[17px] leading-[22px] text-muted-foreground">{t("noDebts")}</Text> : null}
        </View>
      }
      ListFooterComponent={
        data.settled.length > 0 ? (
          <View className="px-margin pt-group">
            <ActionButton label={t(showSettled ? "hideSettled" : "showSettled")} variant="quiet" onPress={() => setShowSettled((shown) => !shown)} />
          </View>
        ) : undefined
      }
      renderItem={({ item: row }) => {
        if (row.kind === "title") return <SectionTitle>{row.label}</SectionTitle>;
        const { debt } = row;
        const late = debt.tone === "overdue";
        const when = debt.settled ? t("debtIsSettled") : dueText(debt.daysUntilDue);
        const shown = debt.settled ? debt.amount : debt.outstanding;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[debt.provider, debt.description, when, money(shown)].filter(Boolean).join(", ")}
            accessibilityHint={debt.settled ? t("editDebt") : t("payDebt")}
            onPress={() => router.push({ pathname: "/budget-debt-pay", params: { id: debt.id } })}
            className="min-h-[64px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
          >
            <View className="flex-1 gap-inline">
              <Text className="text-[17px] leading-[22px]">{debt.provider}</Text>
              {debt.description ? (
                <Text className="text-[15px] leading-[20px] text-muted-foreground" numberOfLines={1}>
                  {debt.description}
                </Text>
              ) : null}
              <Text className={cn("text-[15px] leading-[20px]", late ? "font-semibold text-destructive" : "text-muted-foreground")}>{when}</Text>
            </View>
            <Text className="text-[17px] font-semibold leading-[22px]" style={tabular}>
              {money(shown)}
            </Text>
          </Pressable>
        );
      }}
    />
  );
}
