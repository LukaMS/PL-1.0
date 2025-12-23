import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, YStack } from "tamagui";

export default function CoachHomeScreen() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <YStack f={1} ai="center" jc="center" p="$4">
        <Text fontSize="$8" fontWeight="800">
          Coach Home
        </Text>
        <Text color="$gray10" mt="$2">
          Tabs + Drawer are wired up ✅
        </Text>
      </YStack>
    </SafeAreaView>
  );
}
