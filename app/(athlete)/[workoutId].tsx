import WorkoutDetailPageComponent from "@/components/athlete/History/WorkoutDetailPageComponent";
import {
  historyService,
  type WorkoutDetails,
} from "@/services/history.service";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Spinner, Text, YStack } from "tamagui";

export default function WorkoutDetailScreen() {
  const { workoutId } = useLocalSearchParams();
  const [workout, setWorkout] = useState<WorkoutDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void load();
  }, [workoutId]);

  const load = async () => {
    if (typeof workoutId !== "string") return;

    try {
      setLoading(true);
      const data = await historyService.getWorkoutDetails(workoutId);
      setWorkout(data);
    } catch (e) {
      console.error("Error loading workout details:", e);
      setWorkout(null);
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => router.back();

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });

  const formatDuration = (sec: number | null) => {
    if (!sec || sec <= 0) return "0 min";
    const minutes = Math.round(sec / 60);
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins} min`;
  };

  if (loading) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: "#f5f5f5" }}
        edges={["top"]}
      >
        <YStack f={1} ai="center" jc="center">
          <Spinner size="large" color="#7c3aed" />
          <Text fontSize="$3" color="$gray10" mt="$3">
            Loading workout details...
          </Text>
        </YStack>
      </SafeAreaView>
    );
  }

  if (!workout) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: "#f5f5f5" }}
        edges={["top"]}
      >
        <YStack f={1} ai="center" jc="center" p="$4">
          <Text
            fontSize="$5"
            fontWeight="bold"
            color="$gray12"
            textAlign="center"
          >
            Workout Not Found
          </Text>
          <Button
            size="$4"
            backgroundColor="#7c3aed"
            color="white"
            onPress={handleBack}
            mt="$4"
          >
            Go Back
          </Button>
        </YStack>
      </SafeAreaView>
    );
  }

  return (
    <WorkoutDetailPageComponent
      workout={workout}
      onBack={handleBack}
      formatDate={formatDate}
      formatTime={formatTime}
      formatDuration={formatDuration}
    />
  );
}
