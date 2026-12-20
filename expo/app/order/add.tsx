import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";

import { ActionButton } from "@/components/app/ActionButton";
import { BottomBar } from "@/components/app/BottomBar";
import { Chip } from "@/components/app/Chip";
import { QtyStepper } from "@/components/app/QtyStepper";
import { SkeletonRows } from "@/components/app/Skeleton";
import { HeaderActions } from "@/components/native/HeaderActions";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { addOrderItems, createTable, deleteTable } from "@/lib/api.gen";
import { errorText } from "@/lib/errors";
import { success } from "@/lib/haptics";
import { pick, t, tableTitle } from "@/lib/i18n";
import { readable } from "@/lib/layout";
import { money } from "@/lib/money";
import { keyboardScrollProps } from "@/lib/motion";
import { deliveryStore } from "@/lib/delivery";
import { comboPicks, priceFor, sellable } from "@/lib/orderRules";
import { findTable, menuStore, putOrder, tablesStore, type Combo, type MenuItem } from "@/lib/tables";
import { tabular } from "@/lib/text";
import { space } from "@/lib/theme";
import { uuid } from "@/lib/uuid";
import { cn } from "@/lib/utils";

type Line = { qty: number; notes: string; addonIds: string[] };
type Cart = Record<string, Line>;
// One combo on its way to the order; its id is picked when it is added, so a retry never adds it twice.
type CartCombo = { groupId: string; comboId: string; choices: { groupId: string; menuItemId: string }[] };
type Row = { kind: "combo"; combo: Combo } | { kind: "item"; item: MenuItem };

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function AddItemsScreen() {
  // `platform` is set for a delivery order: it has no table and sells at that platform's prices.
  const params = useLocalSearchParams<{ table: string; orderId?: string; platform?: string }>();
  const number = Number(params.table);
  const platformId = params.platform || undefined;
  const delivery = Boolean(platformId);
  const router = useRouter();
  const toast = useToast();
  const menu = menuStore.use();
  const tables = tablesStore.use();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [cart, setCart] = useState<Cart>({});
  const [comboCart, setComboCart] = useState<CartCombo[]>([]);
  const [chosen, setChosen] = useState<Record<string, Record<string, string>>>({});
  const [busy, setBusy] = useState(false);
  // A new table's order id is picked once, and line ids are kept while the cart is unchanged, so a retry after a
  // lost answer adds nothing twice.
  const newOrderId = useRef(uuid());
  const attempt = useRef<{ signature: string; ids: Record<string, string> } | null>(null);

  useEffect(() => {
    void menuStore.refresh();
  }, []);

  const table = findTable(tables.data, number);
  const label = table ? tableTitle(table.label) : "";
  const items = menu.data?.items ?? [];
  const categories = menu.data?.categories ?? [];
  // Combos are sold at the tables only.
  const combos = useMemo(() => (delivery ? [] : (menu.data?.combos ?? [])), [delivery, menu.data]);
  const priceOf = (item: MenuItem) => priceFor(item, platformId);

  const shown = useMemo<Row[]>(() => {
    const query = plain(search.trim());
    const comboRows =
      category === "all" || category === "combos"
        ? combos.filter((combo) => !query || plain(`${combo.name} ${combo.nameEn}`).includes(query)).map((combo): Row => ({ kind: "combo", combo }))
        : [];
    const itemRows =
      category === "combos"
        ? []
        : items
            .filter((item) => (category === "all" || item.categoryId === category) && (!query || plain(`${item.name} ${item.nameEn}`).includes(query)))
            .map((item): Row => ({ kind: "item", item }));
    return [...comboRows, ...itemRows];
  }, [items, combos, category, search]);

  const lines = Object.entries(cart).filter(([, line]) => line.qty > 0);
  const count = lines.reduce((s, [, line]) => s + line.qty, 0) + comboCart.length;
  const amount =
    lines.reduce((s, [id, line]) => {
      const item = items.find((m) => m.id === id);
      if (!item) return s;
      const extras = item.addons.filter((a) => line.addonIds.includes(a.id)).reduce((e, a) => e + a.extraPrice, 0);
      return s + line.qty * (priceOf(item) + extras);
    }, 0) + comboCart.reduce((s, entry) => s + (combos.find((combo) => combo.id === entry.comboId)?.price ?? 0), 0);

  const change = (id: string, patch: Partial<Line>) =>
    setCart((prev) => ({ ...prev, [id]: { ...(prev[id] ?? { qty: 0, notes: "", addonIds: [] }), ...patch } }));

  async function submit() {
    if (count === 0 || busy) return;
    setBusy(true);
    const signature = JSON.stringify([lines, comboCart]);
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, ids: Object.fromEntries(lines.map(([id]) => [id, uuid()])) };
    }
    const ids = attempt.current.ids;
    try {
      const result = await addOrderItems({
        orderId: params.orderId ?? newOrderId.current,
        tableNumber: delivery ? 0 : number,
        ...(comboCart.length > 0 ? { combos: comboCart } : {}),
        items: lines.map(([id, line]) => ({ id: ids[id] ?? uuid(), menuItemId: id, quantity: line.qty, notes: line.notes.trim(), addonIds: line.addonIds })),
      });
      success();
      if (delivery) {
        // A delivery order has no table: it lives in the delivery list, not in the room.
        void deliveryStore.refresh();
        toast.show({ message: t("addedDelivery", { n: count }) });
        router.back();
        return;
      }
      putOrder(result.order);
      void tablesStore.refresh();
      toast.show({ message: t("added", { n: count, table: label }) });
      if (params.orderId) router.back();
      else router.replace({ pathname: "/order/[table]", params: { table: String(number) } });
    } catch (error) {
      setBusy(false);
      toast.show({ message: errorText(error) });
      void menuStore.refresh();
    }
  }

  async function removeTable() {
    if (!table) return;
    const name = table.label;
    try {
      await deleteTable({ number });
      await tablesStore.refresh();
      router.back();
      toast.show({
        message: t("tableDeleted"),
        action: {
          label: t("undo"),
          onPress: () => {
            void createTable({ name })
              .then(() => tablesStore.refresh())
              .catch((error: unknown) => toast.show({ message: errorText(error) }));
          },
        },
      });
    } catch (error) {
      toast.show({ message: errorText(error) });
    }
  }

  const canDeleteTable = !delivery && !params.orderId && table && !table.order && table.subOrders.length === 0;

  const header = (
    <View className="gap-item pb-stack pt-stack">
      <View className="px-margin">
        <Input
          accessibilityLabel={t("search")}
          placeholder={t("search")}
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          className="text-[17px]"
        />
      </View>
      {categories.length > 0 || combos.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.stack }}
        >
          {[
            { id: "all", name: t("all"), nameEn: t("all") },
            ...(combos.length > 0 ? [{ id: "combos", name: t("combos"), nameEn: t("combos") }] : []),
            ...categories,
          ].map((c) => {
            const selected = category === c.id;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setCategory(c.id)}
                className={cn("min-h-[44px] items-center justify-center rounded-full px-4", selected ? "bg-primary" : "bg-secondary active:bg-secondary/70")}
              >
                <Text className={cn("text-[15px] font-medium", selected ? "text-primary-foreground" : "text-foreground")}>{pick(c.name, c.nameEn)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <HeaderActions
        actions={
          canDeleteTable
            ? [{ icon: "ellipsis.circle", label: t("more"), menu: [{ label: t("deleteTable"), icon: "trash", destructive: true, onPress: () => void removeTable() }] }]
            : []
        }
      />
      <View className="flex-1 bg-background">
        <FlatList
          data={shown}
          keyExtractor={(row) => (row.kind === "combo" ? `c${row.combo.id}` : row.item.id)}
          contentInsetAdjustmentBehavior="automatic"
          className="flex-1"
          contentContainerStyle={{ paddingBottom: space.group, ...readable }}
          {...keyboardScrollProps}
          ListHeaderComponent={header}
          ItemSeparatorComponent={() => <View className="ml-margin h-hairline bg-border" />}
          ListEmptyComponent={
            menu.data === null ? (
              menu.error ? (
                <View className="gap-item px-margin py-inset">
                  <Text className="text-[17px] leading-[22px] text-muted-foreground">{t("loadFailed")}</Text>
                  <ActionButton label={t("retry")} variant="quiet" onPress={() => void menuStore.refresh()} />
                </View>
              ) : (
                <SkeletonRows />
              )
            ) : (
              <Text className="px-margin py-inset text-[17px] leading-[22px] text-muted-foreground">
                {items.length === 0 && combos.length === 0 ? t("menuEmpty") : t("noResults")}
              </Text>
            )
          }
          renderItem={({ item: row }) => {
            if (row.kind === "combo") {
              const combo = row.combo;
              const name = pick(combo.name, combo.nameEn);
              const picks = comboPicks(combo.groups, chosen[combo.id]);
              const inCart = comboCart.filter((entry) => entry.comboId === combo.id).length;
              const includes = combo.items.map((part) => `${part.quantity > 1 ? `${part.quantity}× ` : ""}${pick(part.name, part.nameEn)}`).join(", ");
              return (
                <View className={cn("gap-stack px-margin py-item", !picks && "opacity-50")}>
                  <View className="min-h-[44px] flex-row items-center gap-item">
                    <View className="flex-1 gap-inline">
                      <Text className="text-[13px] font-semibold leading-[18px] text-muted-foreground">{t("combos")}</Text>
                      <Text className="text-[17px] leading-[22px]">{name}</Text>
                      <Text className="text-[15px] leading-[20px] text-muted-foreground" style={tabular}>
                        {money(combo.price)}
                      </Text>
                    </View>
                    {picks ? (
                      <QtyStepper
                        label={name}
                        value={inCart}
                        onChange={(next) =>
                          setComboCart((prev) => {
                            if (next > inCart) return [...prev, { groupId: uuid(), comboId: combo.id, choices: picks }];
                            const last = prev.map((entry) => entry.comboId).lastIndexOf(combo.id);
                            return prev.filter((_, i) => i !== last);
                          })
                        }
                      />
                    ) : (
                      <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("soldOut")}</Text>
                    )}
                  </View>
                  {includes ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("comboIncludes", { items: includes })}</Text> : null}
                  {picks
                    ? combo.groups.map((group) => {
                        const groupName = pick(group.label, group.labelEn);
                        const current = picks.find((p) => p.groupId === group.id)?.menuItemId;
                        return (
                          <View key={group.id} className="gap-stack">
                            <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{groupName}</Text>
                            <View accessibilityRole="radiogroup" accessibilityLabel={`${name}, ${groupName}`} className="flex-row flex-wrap gap-stack">
                              {group.options
                                .filter((option) => option.isAvailable)
                                .map((option) => (
                                  <Chip
                                    key={option.menuItemId}
                                    label={pick(option.name, option.nameEn)}
                                    selected={current === option.menuItemId}
                                    onPress={() => setChosen((prev) => ({ ...prev, [combo.id]: { ...prev[combo.id], [group.id]: option.menuItemId } }))}
                                  />
                                ))}
                            </View>
                          </View>
                        );
                      })
                    : null}
                </View>
              );
            }
            const item = row.item;
            const available = sellable(item, platformId);
            const line = cart[item.id];
            const qty = line?.qty ?? 0;
            const name = pick(item.name, item.nameEn);
            return (
              <View className={cn("px-margin py-item", !available && "opacity-50")}>
                <View className="min-h-[44px] flex-row items-center gap-item">
                  <View className="flex-1 gap-inline">
                    <Text className="text-[17px] leading-[22px]">{name}</Text>
                    <View className="flex-row items-baseline gap-stack">
                      <Text className="text-[15px] leading-[20px] text-muted-foreground" style={tabular}>
                        {money(priceOf(item))}
                      </Text>
                      {priceOf(item) !== item.price ? (
                        <Text className="text-[13px] leading-[18px] text-muted-foreground line-through" style={tabular}>
                          {money(item.price)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  {available ? (
                    <QtyStepper label={name} value={qty} onChange={(next) => change(item.id, { qty: next })} />
                  ) : (
                    <Text className="text-[15px] leading-[20px] text-muted-foreground">{t("soldOut")}</Text>
                  )}
                </View>
                {qty > 0 ? (
                  <View className="mt-stack gap-stack">
                    {item.addons.length > 0 ? (
                      <View className="flex-row flex-wrap gap-stack">
                        {item.addons.map((addon) => {
                          const on = line?.addonIds.includes(addon.id) ?? false;
                          return (
                            <Pressable
                              key={addon.id}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: on }}
                              onPress={() =>
                                change(item.id, {
                                  addonIds: on ? (line?.addonIds ?? []).filter((id) => id !== addon.id) : [...(line?.addonIds ?? []), addon.id],
                                })
                              }
                              className={cn("min-h-[44px] items-center justify-center rounded-full px-4", on ? "bg-primary" : "bg-secondary active:bg-secondary/70")}
                            >
                              <Text className={cn("text-[15px] font-medium", on ? "text-primary-foreground" : "text-foreground")}>
                                {pick(addon.name, addon.nameEn)}
                                {addon.extraPrice > 0 ? ` +${money(addon.extraPrice)}` : ""}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}
                    <Input
                      accessibilityLabel={`${t("note")}, ${name}`}
                      placeholder={t("note")}
                      value={line?.notes ?? ""}
                      onChangeText={(notes) => change(item.id, { notes })}
                      maxLength={300}
                      className="text-[15px]"
                    />
                  </View>
                ) : null}
              </View>
            );
          }}
        />
        {count > 0 ? (
          <BottomBar>
            <View style={readable}>
              <ActionButton label={t("addCount", { n: count, total: money(amount) })} busy={busy} onPress={() => void submit()} />
            </View>
          </BottomBar>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}
