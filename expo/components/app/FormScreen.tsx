import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { space } from "@/lib/theme";

import { BottomBar } from "./BottomBar";

/** A form: its fields scroll above the keyboard and its action stays within thumb reach. */
export function FormScreen({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View className="flex-1 bg-background">
        <ScrollView
          className="flex-1"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ padding: space.margin, paddingBottom: space.group, gap: space.inset, ...readable }}
          {...keyboardScrollProps}
        >
          {children}
        </ScrollView>
        <BottomBar>
          <View style={readable}>{footer}</View>
        </BottomBar>
      </View>
    </KeyboardAvoidingView>
  );
}
