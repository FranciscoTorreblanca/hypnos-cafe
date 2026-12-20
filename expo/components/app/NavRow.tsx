import { SymbolView } from "expo-symbols";
import { Pressable } from "react-native";
import type { SFSymbol } from "expo-symbols";

import { Text } from "@/components/ui/Text";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** A row that opens another screen of the app. */
export function NavRow({ icon, label, onPress }: { icon: SFSymbol; label: string; onPress: () => void }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="min-h-[52px] flex-row items-center gap-item px-margin py-item active:bg-secondary"
    >
      <SymbolView {...symbolProps(icon)} size={22} tintColor={c.foreground} />
      <Text className="flex-1 text-[17px] leading-[22px]">{label}</Text>
      <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={c.mutedForeground} />
    </Pressable>
  );
}
