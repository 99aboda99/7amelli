import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useHameliUi } from "../../src/hooks/useTheme";
import { useAppStore } from "../../src/store/useAppStore";

export default function TabsLayout() {
  const { theme, t } = useHameliUi();
  const activeCount = useAppStore(
    (s) =>
      s.tasks.filter(
        (item) =>
          item.state === "Queued" ||
          item.state === "Downloading" ||
          item.state === "Remuxing" ||
          item.state === "Converting" ||
          item.state === "Probing",
      ).length,
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.sidebar,
          borderTopColor: theme.border,
          borderTopWidth: 1,
          height: 66,
          paddingBottom: 10,
          paddingTop: 8,
        },
        tabBarActiveTintColor: theme.textPrimary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabs.home,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="flash-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="downloads"
        options={{
          title: t.tabs.downloads,
          tabBarBadge: activeCount > 0 ? activeCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: theme.pillActiveBg,
            color: theme.pillActiveText,
            fontSize: 10,
          },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cloud-download-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t.tabs.settings,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
