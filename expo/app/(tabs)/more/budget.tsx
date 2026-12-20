import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { Line, SectionTitle } from "@/components/app/Line";
import { NavRow } from "@/components/app/NavRow";
import { Notice } from "@/components/app/Notice";
import { SkeletonRows } from "@/components/app/Skeleton";
import { StaffGate, useCanWork } from "@/components/app/StaffGate";
import { StatGrid } from "@/components/app/StatTile";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { ApiError } from "@/lib/api.gen";
import { barShare, budgetStore, costMoney, coverageShare, dueText, frequencyText, signedMoney, type Budget } from "@/lib/budget";
import { pick, t, whenText } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { symbolProps } from "@/lib/symbols";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

function Summary({ budget }: { budget: Budget }) {
  const router = useRouter();
  const c = useThemeColors();
  const { month } = budget;
  const hasCosts = month.fixedPlan + month.variableSpent > 0;
  const covered = month.coverage >= 1;
  const coverage = !hasCosts ? t("coverageNone") : covered ? t("coverageOk") : t("coverageShort", { pct: Math.round(month.coverage * 100) });
  const largest = budget.spending[0]?.amount ?? 0;
  const tiles = [
    { label: t("cash"), value: signedMoney(budget.cash) },
    { label: t("card"), value: signedMoney(budget.card) },
    ...(budget.deliveryPending > 0 ? [{ label: t("deliveryPending"), value: money(budget.deliveryPending) }] : []),
  ];

  return (
    <View>
      <View className="gap-inline px-margin pt-inset">
        <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("available")}</Text>
        <Text
          accessibilityLabel={`${t("available")} ${signedMoney(budget.total)}`}
          className={cn("text-[56px] font-bold leading-[66px] tracking-tighter", budget.total < 0 && "text-destructive")}
          style={tabular}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {signedMoney(budget.total)}
        </Text>
        <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("confirmedAt", { time: whenText(budget.confirmedAt) })}</Text>
      </View>

      <View className="pt-group">
        <StatGrid tiles={tiles} />
      </View>

      <View className="flex-row gap-item px-margin pt-group">
        <View className="flex-1">
          <ActionButton label={t("addExpense")} onPress={() => router.push("/budget-expense")} />
        </View>
        <View className="flex-1">
          <ActionButton label={t("transferMoney")} accessibilityLabel={t("transferTitle")} variant="quiet" onPress={() => router.push("/budget-transfer")} />
        </View>
      </View>

      <SectionTitle>{t("thisMonth")}</SectionTitle>
      <View accessible accessibilityLabel={coverage} className="gap-stack px-margin pb-stack">
        <View className="h-[10px] overflow-hidden rounded-full bg-secondary">
          <View
            className="h-[10px] rounded-full"
            style={{ width: `${coverageShare(month.coverage) * 100}%`, backgroundColor: hasCosts && !covered ? c.destructive : c.primary }}
          />
        </View>
        <Text className="text-[15px] leading-[20px] text-muted-foreground">{coverage}</Text>
      </View>
      <Line label={t("monthIncome")} value={money(month.income)} />
      <Line label={t("fixedCosts")} detail={t("paidSoFar", { amount: money(month.fixedPaid) })} value={costMoney(month.fixedPlan)} />
      <Line label={t("variableCosts")} value={costMoney(month.variableSpent)} />
      <Line label={t("monthResult")} value={signedMoney(month.result)} strong />

      {budget.spending.length > 0 ? (
        <>
          <SectionTitle>{t("spendByCategory")}</SectionTitle>
          {budget.spending.map((category) => {
            const name = pick(category.name, category.nameEn);
            return (
              <View key={category.id} accessible accessibilityLabel={`${name}, ${money(category.amount)}`} className="min-h-[52px] justify-center gap-stack px-margin py-stack">
                <View className="flex-row items-center gap-item">
                  <Text className="flex-1 text-[17px] leading-[22px]" numberOfLines={1}>
                    {name}
                  </Text>
                  <Text className="text-[17px] leading-[22px]" style={tabular}>
                    {money(category.amount)}
                  </Text>
                </View>
                <View className="h-[6px] overflow-hidden rounded-full bg-secondary">
                  <View
                    className="h-[6px] rounded-full"
                    style={{ width: `${barShare(category.amount, largest) * 100}%`, backgroundColor: category.color || c.mutedForeground }}
                  />
                </View>
              </View>
            );
          })}
        </>
      ) : null}

      <View className="pt-group">
        <NavRow icon="list.bullet" label={t("expenses")} onPress={() => router.push("/more/budget-expenses")} />
        <NavRow icon="doc.text" label={t("debts")} onPress={() => router.push("/more/budget-debts")} />
        <NavRow icon="slider.horizontal.3" label={t("adjustBalance")} onPress={() => router.push("/budget-adjust")} />
      </View>

      <SectionTitle>{t("fixedExpenses")}</SectionTitle>
      <View className="px-margin pb-stack">
        <ActionButton label={t("newFixed")} variant="quiet" onPress={() => router.push("/budget-fixed")} />
      </View>
    </View>
  );
}

export default function BudgetScreen() {
  const usable = useCanWork();
  const router = useRouter();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const { data, error } = budgetStore.use();
  const [pulling, setPulling] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (usable) void budgetStore.refresh();
    }, [usable]),
  );

  if (!usable) return <StaffGate>{null}</StaffGate>;

  if (error instanceof ApiError && error.status === 403) {
    return <Notice title={t("budget")} body={t("errForbidden")} />;
  }

  if (data === null) {
    return error ? (
      <Notice title={t("loadFailed")} body={t("errNetwork")}>
        <ActionButton label={t("retry")} onPress={() => void budgetStore.refresh()} />
      </Notice>
    ) : (
      <View className="flex-1 bg-background" style={{ paddingTop: space.inset }}>
        <SkeletonRows />
      </View>
    );
  }

  return (
    <FlatList
      data={data.fixed}
      keyExtractor={(fixed) => fixed.id}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1, paddingBottom: clearance + space.group, ...readable }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={c.mutedForeground}
          onRefresh={() => {
            setPulling(true);
            void budgetStore.refresh().finally(() => setPulling(false));
          }}
        />
      }
      ListHeaderComponent={<Summary budget={data} />}
      ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
      renderItem={({ item: fixed }) => {
        const due = fixed.paid ? t("fixedPaid") : dueText(fixed.daysUntilDue);
        const late = !fixed.paid && fixed.tone === "overdue";
        const cycle = frequencyText(fixed.frequency);
        return (
          <View className="flex-row items-center">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={[fixed.name, cycle, due, money(fixed.amount)].filter(Boolean).join(", ")}
              accessibilityHint={t("payFixed")}
              onPress={() => router.push({ pathname: "/budget-expense", params: { fixed: fixed.id } })}
              className="min-h-[64px] flex-1 flex-row items-center gap-item py-item pl-margin active:bg-secondary"
            >
              <View className="flex-1 gap-inline">
                <Text className="text-[17px] leading-[22px]">{fixed.name}</Text>
                <Text className={cn("text-[15px] leading-[20px]", late ? "font-semibold text-destructive" : "text-muted-foreground")}>{due}</Text>
              </View>
              <View className="items-end gap-inline">
                <Text className="text-[17px] font-semibold leading-[22px]" style={tabular}>
                  {money(fixed.amount)}
                </Text>
                {cycle ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{cycle}</Text> : null}
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("editNamed", { name: fixed.name })}
              onPress={() => router.push({ pathname: "/budget-fixed", params: { id: fixed.id } })}
              className="min-h-[64px] min-w-[56px] items-center justify-center pr-inline active:bg-secondary"
            >
              <SymbolView {...symbolProps("pencil")} size={20} tintColor={c.mutedForeground} />
            </Pressable>
          </View>
        );
      }}
    />
  );
}
