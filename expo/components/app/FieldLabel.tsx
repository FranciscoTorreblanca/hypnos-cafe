import { Text } from "@/components/ui/Text";

/** The quiet title above a group of choices in a form. */
export function FieldLabel({ children }: { children: string }) {
  return <Text className="text-[15px] font-semibold leading-[20px] text-muted-foreground">{children}</Text>;
}
