import { AuthProvider } from "@/providers/AuthContext";
import { SupabaseAutoRefreshController } from "@/providers/AuthRefreshController";
import { Stack } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { TamaguiProvider, Theme } from "tamagui";
import config from "../tamagui.config";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <TamaguiProvider config={config}>
        <Theme name="light">
          <AuthProvider>
            <SupabaseAutoRefreshController />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(auth)" />
            </Stack>
          </AuthProvider>
        </Theme>
      </TamaguiProvider>
    </GestureHandlerRootView>
  );
}
