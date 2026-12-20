import { Pressable } from "react-native";

import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { cn } from "@/lib/utils";

/** One option of a short choice; the chosen one is the strongest on the row. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      onPress={() => {
        tick();
        onPress();
      }}
      className={cn("min-h-[44px] items-center justify-center rounded-full px-4", selected ? "bg-primary" : "bg-secondary active:bg-secondary/70")}
    >
      <Text className={cn("text-[15px] font-medium", selected ? "text-primary-foreground" : "text-foreground")}>{label}</Text>
    </Pressable>
  );
}
