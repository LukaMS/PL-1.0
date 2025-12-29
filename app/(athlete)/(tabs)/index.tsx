import { useActiveWorkout } from "@/providers/ActiveWorkout.provider";
import { debugDumpLocalTables } from "@/repos/debug.local.repo";
import { useRouter } from "expo-router";
import React from "react";
import { Button, H2, Paragraph, YStack } from "tamagui";

export default function IndexScreen() {
  const router = useRouter();
  const { state, actions } = useActiveWorkout();

  const onStart = async () => {
    const id = await actions.startWorkout("Workout");
    router.push({ pathname: "/(athlete)/active-workout", params: { id } });
  };

  const dumpTables = () => {
    debugDumpLocalTables();
  };

  return (
    <YStack flex={1} padding="$4" gap="$4">
      <YStack gap="$2">
        <H2>Dashboard</H2>
        <Paragraph opacity={0.7}>
          Start a workout and log sets offline.
        </Paragraph>
      </YStack>

      <Button
        size="$5"
        onPress={onStart}
        disabled={state.saving || state.loading}
      >
        Start workout
      </Button>
      <Button size="$5" onPress={dumpTables}>
        Dump
      </Button>

      {!!state.error && <Paragraph color="$red10">{state.error}</Paragraph>}
    </YStack>
  );
}
