import { ActivityIndicator, Pressable } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "quiet" | "destructive";
  busy?: boolean;
  disabled?: boolean;
  className?: string;
  /** What VoiceOver says when the visible label alone would be ambiguous in a list. */
  accessibilityLabel?: string;
}

const fills = {
  primary: "bg-primary active:bg-primary/90",
  quiet: "bg-secondary active:bg-secondary/70",
  destructive: "bg-destructive active:bg-destructive/90",
};
const labels = {
  primary: "text-primary-foreground",
  quiet: "text-foreground",
  destructive: "text-destructive-foreground",
};

/** The screen's full-width action; shows its own wait while the server answers. */
export function ActionButton({ label, onPress, variant = "primary", busy, disabled, className, accessibilityLabel }: ActionButtonProps) {
  const c = useThemeColors();
  const spinner = variant === "primary" ? c.primaryForeground : variant === "destructive" ? c.destructiveForeground : c.foreground;
  const off = Boolean(disabled || busy);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: off, busy: Boolean(busy) }}
      disabled={off}
      onPress={onPress}
      className={cn("min-h-[52px] items-center justify-center rounded-control px-4", fills[variant], disabled && "opacity-40", className)}
    >
      {busy ? (
        <ActivityIndicator color={spinner} />
      ) : (
        <Text className={cn("text-center text-[17px] font-semibold", labels[variant])}>{label}</Text>
      )}
    </Pressable>
  );
}
