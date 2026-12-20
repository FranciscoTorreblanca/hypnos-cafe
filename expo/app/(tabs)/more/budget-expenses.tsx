import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { SkeletonRows } from "@/components/app/Skeleton";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { listBudgetExpenses } from "@/lib/api.gen";
import { sourceText, type BudgetExpense } from "@/lib/budget";
import { errorText } from "@/lib/errors";
import { pick, t, whenText } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { useAppSession } from "@/lib/session";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";

interface Page {
  business: string | null;
  expenses: BudgetExpense[];
  next: number | null;
  status: "loading" | "ready" | "failed";
}

export default function BudgetExpensesScreen() {
  const toast = useToast();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const session = useAppSession();
  const business = session.status === "ready" ? session.session.currentBusinessId : null;
  const [page, setPage] = useState<Page>({ business, expenses: [], next: null, status: "loading" });
  const [pulling, setPulling] = useState(false);
  const [adding, setAdding] = useState(false);
  const latest = useRef(business);
  latest.current = business;

  const loadFirst = useCallback(async (asked: string | null) => {
    try {
      const answer = await listBudgetExpenses({});
      if (latest.current === asked) setPage({ business: asked, expenses: answer.expenses, next: answer.nextOffset, status: "ready" });
    } catch {
      if (latest.current === asked) setPage((p) => (p.business === asked && p.status === "ready" ? p : { business: asked, expenses: [], next: null, status: "failed" }));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadFirst(business);
    }, [business, loadFirst]),
  );

  async function loadMore() {
    if (adding || page.next === null) return;
    const asked = business;
    setAdding(true);
    try {
      const answer = await listBudgetExpenses({ offset: page.next });
      if (latest.current === asked) {
        setPage((p) => {
          const known = new Set(p.expenses.map((e) => e.id));
          return { ...p, expenses: [...p.expenses, ...answer.expenses.filter((e) => !known.has(e.id))], next: answer.nextOffset };
        });
      }
    } catch (error) {
      toast.show({ message: errorText(error) });
    } finally {
      setAdding(false);
    }
  }

  // Another business's expenses never stay on screen while this one's are on their way.
  const current = page.business === business;
  const status = current ? page.status : "loading";

  return (
    <FlatList
      data={status === "ready" ? page.expenses : []}
      keyExtractor={(expense) => expense.id}
      contentInsetAdjustmentBehavior="automatic"
      className="flex-1 bg-background"
      contentContainerStyle={{ flexGrow: 1, paddingTop: space.inset, paddingBottom: clearance + space.group, ...readable }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={c.mutedForeground}
          onRefresh={() => {
            setPulling(true);
            void loadFirst(business).finally(() => setPulling(false));
          }}
        />
      }
      ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
      ListEmptyComponent={
        status === "loading" ? (
          <SkeletonRows />
        ) : status === "failed" ? (
          <View className="gap-item px-margin">
            <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("loadFailed")}</Text>
            <ActionButton label={t("retry")} onPress={() => void loadFirst(business)} />
          </View>
        ) : (
          <Text className="px-margin text-[17px] leading-[22px] text-muted-foreground">{t("noExpenses")}</Text>
        )
      }
      ListFooterComponent={
        status === "ready" && page.next !== null ? (
          <View className="px-margin pt-inset">
            {adding ? <ActivityIndicator color={c.mutedForeground} /> : <ActionButton label={t("loadMore")} variant="quiet" onPress={() => void loadMore()} />}
          </View>
        ) : undefined
      }
      renderItem={({ item: expense }) => {
        const category = pick(expense.categoryName, expense.categoryNameEn) || t("noCategory");
        const title = expense.note || category;
        const detail = [expense.note ? category : null, whenText(expense.paidAt), sourceText(expense.source)].filter(Boolean).join(", ");
        return (
          <View accessible accessibilityLabel={`${title}, ${detail}, ${money(expense.amount)}`} className="min-h-[64px] flex-row items-center gap-item px-margin py-item">
            <View className="flex-1 gap-inline">
              <Text className="text-[17px] leading-[22px]">{title}</Text>
              <Text className="text-[15px] leading-[20px] text-muted-foreground">{detail}</Text>
            </View>
            <Text className="text-[17px] font-semibold leading-[22px]" style={tabular}>
              −{money(expense.amount)}
            </Text>
          </View>
        );
      }}
    />
  );
}
