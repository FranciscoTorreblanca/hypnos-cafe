import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View
      className="flex-1 justify-between bg-primary px-margin"
      style={{ paddingTop: insets.top + 96, paddingBottom: insets.bottom + 32 }}
    >
      <View className="gap-item">
        <Text
          accessibilityRole="header"
          className="text-[56px] font-bold leading-[66px] tracking-tighter text-primary-foreground"
        >
          Hypnos
        </Text>
        <Text className="text-[22px] leading-[28px] text-primary-foreground/80">
          Mesas, órdenes, cocina y caja, desde tu teléfono.
        </Text>
      </View>
      <Text className="text-[15px] leading-[20px] text-primary-foreground/70">
        El inicio de sesión con tu cuenta del negocio se activa en el siguiente paso.
      </Text>
    </View>
  );
}
