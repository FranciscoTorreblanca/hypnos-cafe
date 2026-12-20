import type { Ref } from "react";
import { View, type TextInputInstance, type TextInputProps } from "react-native";

import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/utils";

interface FieldProps extends TextInputProps {
  /** Always visible above the field: a placeholder disappears as soon as someone types. */
  label: string;
  hint?: string;
  className?: string;
  ref?: Ref<TextInputInstance>;
}

export function Field({ label, hint, className, ref, ...props }: FieldProps) {
  return (
    <View className="gap-stack">
      <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{label}</Text>
      <Input
        ref={ref}
        accessibilityLabel={label}
        {...(hint ? { accessibilityHint: hint } : {})}
        className={cn("min-h-[52px] text-[17px]", className)}
        {...props}
      />
      {hint ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{hint}</Text> : null}
    </View>
  );
}
