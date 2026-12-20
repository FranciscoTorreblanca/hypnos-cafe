import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { SkeletonRows } from "@/components/app/Skeleton";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { reorderTables } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { success, tick } from "@/lib/haptics";
import { t, tableTitle } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { moved } from "@/lib/orderRules";
import { symbolProps } from "@/lib/symbols";
import { tablesStore } from "@/lib/tables";
import { tabular } from "@/lib/text";
import { space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export default function ReorderTablesScreen() {
  const router = useRouter();
  const toast = useToast();
  const c = useThemeColors();
  const { data } = tablesStore.use();
  // The arrangement being made; it starts from the room as it is and is saved in one go.
  const [numbers, setNumbers] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data === null) void tablesStore.refresh();
    else setNumbers((current) => current ?? data.map((table) => table.number));
  }, [data]);

  const changed = Boolean(numbers && data && numbers.join(",") !== data.map((table) => table.number).join(","));

  async function save() {
    if (!numbers || busy) return;
    setBusy(true);
    try {
      const result = await reorderTables({ numbers });
      tablesStore.mutate(() => result.tables);
      success();
      toast.show({ message: t("tablesReordered") });
      router.back();
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
    }
  }

  const move = (index: number, step: -1 | 1) => {
    tick();
    setNumbers((current) => (current ? moved(current, index, step) : current));
  };

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={numbers ?? []}
        keyExtractor={(number) => String(number)}
        contentInsetAdjustmentBehavior="automatic"
        className="flex-1"
        contentContainerStyle={{ paddingBottom: space.group, ...readable }}
        ListHeaderComponent={<Text className="px-margin pb-stack pt-inset text-[15px] leading-[20px] text-muted-foreground">{t("reorderHint")}</Text>}
        ListEmptyComponent={numbers === null ? <SkeletonRows /> : <Text className="px-margin text-[17px] leading-[22px] text-muted-foreground">{t("noTablesBody")}</Text>}
        ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
        renderItem={({ item: number, index }) => {
          const name = tableTitle(data?.find((table) => table.number === number)?.label ?? String(number));
          const first = index === 0;
          const last = index === (numbers?.length ?? 0) - 1;
          return (
            <View className="min-h-[56px] flex-row items-center gap-stack py-stack pl-margin pr-stack">
              <Text className="w-[32px] text-[17px] leading-[22px] text-muted-foreground" style={tabular}>
                {index + 1}
              </Text>
              <Text className="flex-1 text-[17px] leading-[22px]">{name}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("moveUp", { name })}
                accessibilityState={{ disabled: first }}
                disabled={first}
                onPress={() => move(index, -1)}
                className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-secondary active:bg-secondary/70", first && "opacity-40")}
              >
                <SymbolView {...symbolProps("arrow.up")} size={18} tintColor={c.foreground} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("moveDown", { name })}
                accessibilityState={{ disabled: last }}
                disabled={last}
                onPress={() => move(index, 1)}
                className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-secondary active:bg-secondary/70", last && "opacity-40")}
              >
                <SymbolView {...symbolProps("arrow.down")} size={18} tintColor={c.foreground} />
              </Pressable>
            </View>
          );
        }}
      />
      <BottomBar>
        <View style={readable}>
          <ActionButton label={t("saveOrder")} busy={busy} disabled={!changed} onPress={() => void save()} />
        </View>
      </BottomBar>
    </View>
  );
}
