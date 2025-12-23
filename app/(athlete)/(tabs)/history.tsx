import React from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, YStack } from "tamagui";

export default function AthleteHistoryScreen() {
  return (
    <SafeAreaView style={{ flex: 1 }}>
      <YStack f={1} ai="center" jc="center" p="$4">
        <Text fontSize="$8" fontWeight="800">
          History
        </Text>
        <Text color="$gray10" mt="$2">
          Placeholder screen
        </Text>
      </YStack>
    </SafeAreaView>
  );
}
