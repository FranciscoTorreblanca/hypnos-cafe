import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { t } from "@/lib/i18n";
import { useAppSession } from "@/lib/session";
import { shownTabs, tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const c = useThemeColors();
  const state = useAppSession();
  const shown = shownTabs(state.status === "ready" ? state.session : null);
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.primary, tabBarInactiveTintColor: c.mutedForeground }} tabBar={(props) => <FloatingTabBar {...props} />}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.title),
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.md }} tintColor={color} size={size} />,
            // A hidden section leaves the bar; its screens stay unreachable.
            ...(shown.has(tab.name) ? {} : { href: null }),
          }}
        />
      ))}
    </Tabs>
  );
}
