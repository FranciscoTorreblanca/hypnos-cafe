import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { tabular } from "@/lib/text";

/** One figure with its name, read at a glance; two tiles share a row. */
export function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}, ${value}`} className="min-h-[76px] flex-1 justify-between gap-inline rounded-2xl bg-card p-inset">
      <Text className="text-[15px] leading-[20px] text-muted-foreground" numberOfLines={1}>
        {label}
      </Text>
      <Text className="text-[22px] font-bold leading-[28px] tracking-tight" style={tabular} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

/** Tiles two to a row. */
export function StatGrid({ tiles }: { tiles: { label: string; value: string }[] }) {
  const rows: { label: string; value: string }[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View className="gap-item px-margin">
      {rows.map((row) => (
        <View key={row.map((tile) => tile.label).join("|")} className="flex-row gap-item">
          {row.map((tile) => (
            <StatTile key={tile.label} {...tile} />
          ))}
          {row.length === 1 ? <View className="flex-1" /> : null}
        </View>
      ))}
    </View>
  );
}
