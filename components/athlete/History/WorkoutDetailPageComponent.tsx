import type { WorkoutDetails } from "@/services/history.service";
import { ArrowLeft, Calendar, Clock, TrendingUp } from "lucide-react-native";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Text, XStack, YStack } from "tamagui";

type Props = {
  workout: WorkoutDetails;
  onBack: () => void;
  formatDate: (iso: string) => string;
  formatTime: (iso: string) => string;
  formatDuration: (sec: number | null) => string;
};

export default function WorkoutDetailPageComponent({
  workout,
  onBack,
  formatDate,
  formatTime,
  formatDuration,
}: Props) {
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#f5f5f5" }}
      edges={["top"]}
    >
      <YStack f={1} backgroundColor="#f5f5f5">
        <ScrollView>
          <YStack p="$4" gap="$4">
            {/* Header */}
            <XStack ai="center" gap="$3">
              <Button size="$3" chromeless icon={ArrowLeft} onPress={onBack} />
              <YStack f={1}>
                <Text fontSize="$7" fontWeight="bold" color="$gray12">
                  {workout.title}
                </Text>
                <Text fontSize="$3" color="$gray10">
                  {formatDate(workout.startedAt)}
                </Text>
              </YStack>
            </XStack>

            {/* Summary */}
            <Card elevate size="$4" p="$4" backgroundColor="white">
              <YStack gap="$3">
                <Text fontSize="$4" fontWeight="600" color="$gray12">
                  Workout Summary
                </Text>

                <XStack gap="$4" jc="space-around" flexWrap="wrap">
                  <YStack ai="center" gap="$1">
                    <Clock size={24} color="#7c3aed" />
                    <Text fontSize="$5" fontWeight="bold" color="$gray12">
                      {formatDuration(workout.durationSec)}
                    </Text>
                    <Text fontSize="$2" color="$gray10">
                      Duration
                    </Text>
                  </YStack>

                  <YStack ai="center" gap="$1">
                    <TrendingUp size={24} color="#7c3aed" />
                    <Text fontSize="$5" fontWeight="bold" color="$gray12">
                      {Math.round(workout.totalWeight).toLocaleString()}
                    </Text>
                    <Text fontSize="$2" color="$gray10">
                      Total moved
                    </Text>
                  </YStack>

                  <YStack ai="center" gap="$1">
                    <Calendar size={24} color="#7c3aed" />
                    <Text fontSize="$5" fontWeight="bold" color="$gray12">
                      {workout.exerciseCount}
                    </Text>
                    <Text fontSize="$2" color="$gray10">
                      Exercises
                    </Text>
                  </YStack>
                </XStack>

                <YStack gap="$1">
                  <Text fontSize="$2" color="$gray10">
                    Started: {formatTime(workout.startedAt)}
                  </Text>
                  {workout.endedAt && (
                    <Text fontSize="$2" color="$gray10">
                      Finished: {formatTime(workout.endedAt)}
                    </Text>
                  )}
                </YStack>
              </YStack>
            </Card>

            {/* Exercises */}
            <YStack gap="$3">
              <Text fontSize="$5" fontWeight="bold" color="$gray12">
                Exercises
              </Text>

              {workout.exercises.map((ex, idx) => (
                <Card
                  key={ex.id}
                  elevate
                  size="$4"
                  p="$4"
                  backgroundColor="white"
                >
                  <YStack gap="$3">
                    <YStack gap="$1">
                      <Text fontSize="$2" color="$gray10">
                        Exercise {idx + 1}
                      </Text>
                      <Text fontSize="$5" fontWeight="bold" color="$gray12">
                        {ex.name}
                      </Text>
                      {ex.category && (
                        <Text
                          fontSize="$2"
                          color="$gray10"
                          textTransform="capitalize"
                        >
                          {ex.category}
                        </Text>
                      )}
                    </YStack>

                    {/* Sets */}
                    {ex.sets.length > 0 && (
                      <YStack gap="$2">
                        <Text fontSize="$3" fontWeight="600" color="$gray11">
                          Sets
                        </Text>

                        {ex.sets.map((s) => (
                          <XStack
                            key={s.id}
                            ai="center"
                            jc="space-between"
                            p="$2"
                            backgroundColor="#f9fafb"
                            borderRadius="$2"
                            opacity={s.isCompleted ? 1 : 0.5}
                          >
                            <Text fontSize="$3" color="$gray10" minWidth={60}>
                              Set {s.order}
                            </Text>

                            <XStack gap="$3" flexWrap="wrap" jc="flex-end">
                              <Text
                                fontSize="$3"
                                fontWeight="600"
                                color="$gray12"
                              >
                                {s.weight ?? 0} {s.weightUnit ?? ""}
                              </Text>
                              <Text fontSize="$3" color="$gray10">
                                ×
                              </Text>
                              <Text
                                fontSize="$3"
                                fontWeight="600"
                                color="$gray12"
                              >
                                {s.reps ?? 0} reps
                              </Text>

                              {s.rpe != null && (
                                <Text
                                  fontSize="$3"
                                  fontWeight="600"
                                  color="#7c3aed"
                                >
                                  RPE {s.rpe}
                                </Text>
                              )}
                            </XStack>
                          </XStack>
                        ))}
                      </YStack>
                    )}

                    {/* Notes */}
                    {ex.notes && (
                      <YStack gap="$1">
                        <Text fontSize="$3" fontWeight="600" color="$gray11">
                          Notes
                        </Text>
                        <Text fontSize="$3" color="$gray10">
                          {ex.notes}
                        </Text>
                      </YStack>
                    )}
                  </YStack>
                </Card>
              ))}
            </YStack>

            {/* Workout Notes */}
            {workout.notes && (
              <Card elevate size="$4" p="$4" backgroundColor="white">
                <YStack gap="$2">
                  <Text fontSize="$4" fontWeight="600" color="$gray12">
                    Workout Notes
                  </Text>
                  <Text fontSize="$3" color="$gray10">
                    {workout.notes}
                  </Text>
                </YStack>
              </Card>
            )}
          </YStack>
        </ScrollView>
      </YStack>
    </SafeAreaView>
  );
}
