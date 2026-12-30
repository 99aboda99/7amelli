import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAppStore } from "../src/store/useAppStore";
import { useHameliUi } from "../src/hooks/useTheme";

export default function RootLayout() {
  const bootstrapEngine = useAppStore((s) => s.bootstrapEngine);
  const { theme } = useHameliUi();

  useEffect(() => {
    void bootstrapEngine();
  }, [bootstrapEngine]);

  return (
    <SafeAreaProvider>
      <StatusBar style={theme.isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.canvas },
        }}
      >
        <Stack.Screen name="(tabs)" />
      </Stack>
    </SafeAreaProvider>
  );
}
