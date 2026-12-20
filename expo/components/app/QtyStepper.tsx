import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

interface QtyStepperProps {
  value: number;
  max?: number;
  onChange: (value: number) => void;
  /** What is being counted, for VoiceOver. */
  label: string;
}

/** A count set with the thumb: at zero only the plus shows. */
export function QtyStepper({ value, max = 99, onChange, label }: QtyStepperProps) {
  const c = useThemeColors();
  const step = (next: number) => {
    tick();
    onChange(next);
  };
  return (
    <View className="flex-row items-center">
      {value > 0 ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("lessOf", { name: label })}
            onPress={() => step(value - 1)}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-secondary active:bg-secondary/70"
          >
            <SymbolView {...symbolProps("minus")} size={18} tintColor={c.foreground} />
          </Pressable>
          <Text accessibilityLabel={`${value}, ${label}`} className="min-w-[36px] text-center text-[17px] font-semibold" style={{ fontVariant: ["tabular-nums"] }}>
            {value}
          </Text>
        </>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("moreOf", { name: label })}
        disabled={value >= max}
        onPress={() => step(value + 1)}
        className={
          value > 0
            ? "min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-primary active:bg-primary/90"
            : "min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-secondary active:bg-secondary/70"
        }
        style={{ opacity: value >= max ? 0.4 : 1 }}
      >
        <SymbolView {...symbolProps("plus")} size={18} tintColor={value > 0 ? c.primaryForeground : c.foreground} />
      </Pressable>
    </View>
  );
}
