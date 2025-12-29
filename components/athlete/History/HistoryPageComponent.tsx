import { Calendar, Clock, TrendingUp } from "lucide-react-native";
import { RefreshControl, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card, Spinner, Text, XStack, YStack } from "tamagui";

export type HistoryWorkoutTile = {
  workoutId: string;
  title: string;

  startedAt: string;
  endedAt: string | null;
  durationSec: number | null;

  exerciseCount: number;
  setCount: number;
  repCount: number;

  totalWeight: number;
  maxWeight: number | null;
  avgRpe: number | null;

  status: string;
  templateId: string | null;
  hasNotes: boolean;
};

type HistoryProps = {
  refreshing: boolean;
  onRefresh: () => Promise<void>;
  loading: boolean;

  tiles: HistoryWorkoutTile[];

  thisWeekCount: number;
  totalWeightK: number;

  formatDate: (d: string) => string;
  formatDuration: (sec: number | null) => string;

  onWorkoutPress: (workoutId: string) => void;
};

export default function HistoryPageComponent({
  refreshing,
  onRefresh,
  loading,
  tiles,
  thisWeekCount,
  totalWeightK,
  formatDate,
  formatDuration,
  onWorkoutPress,
}: HistoryProps) {
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#f5f5f5" }}
      edges={["top"]}
    >
      <YStack f={1} backgroundColor="#f5f5f5">
        <ScrollView
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          <YStack p="$4" gap="$4">
            {/* Header */}
            <YStack gap="$2">
              <Text fontSize="$8" fontWeight="bold" color="#111827">
                History
              </Text>
              <Text fontSize="$4" color="#6b7280">
                Your workout history
              </Text>
            </YStack>

            {/* Stats Card */}
            <Card elevate size="$4" p="$4" backgroundColor="white">
              <XStack gap="$4" jc="space-around">
                <YStack ai="center" gap="$1">
                  <Text fontSize="$7" fontWeight="bold" color="#7c3aed">
                    {tiles.length}
                  </Text>
                  <Text fontSize="$2" color="#6b7280">
                    Workouts
                  </Text>
                </YStack>

                <YStack ai="center" gap="$1">
                  <Text fontSize="$7" fontWeight="bold" color="#7c3aed">
                    {thisWeekCount}
                  </Text>
                  <Text fontSize="$2" color="#6b7280">
                    This Week
                  </Text>
                </YStack>

                <YStack ai="center" gap="$1">
                  <Text fontSize="$7" fontWeight="bold" color="#7c3aed">
                    {totalWeightK}k
                  </Text>
                  <Text fontSize="$2" color="#6b7280">
                    Total Weight
                  </Text>
                </YStack>
              </XStack>
            </Card>

            {/* Loading */}
            {loading && (
              <YStack ai="center" py="$8">
                <Spinner size="large" color="#7c3aed" />
                <Text fontSize="$3" color="#6b7280" mt="$3">
                  Loading your workouts...
                </Text>
              </YStack>
            )}

            {/* Empty */}
            {!loading && tiles.length === 0 && (
              <Card elevate size="$4" p="$6" backgroundColor="white">
                <YStack ai="center" gap="$3">
                  <Calendar size={48} color="#d1d5db" />
                  <YStack ai="center" gap="$2">
                    <Text
                      fontSize="$5"
                      fontWeight="bold"
                      color="#111827"
                      textAlign="center"
                    >
                      No Workouts Yet
                    </Text>
                    <Text fontSize="$3" color="#6b7280" textAlign="center">
                      Start your first workout from the Home tab to see your
                      history here.
                    </Text>
                  </YStack>
                </YStack>
              </Card>
            )}

            {/* List */}
            {!loading && tiles.length > 0 && (
              <YStack gap="$3">
                {tiles.map((t) => (
                  <Card
                    key={t.workoutId}
                    elevate
                    size="$4"
                    p="$4"
                    backgroundColor="white"
                    pressStyle={{ opacity: 0.7, scale: 0.98 }}
                    onPress={() => onWorkoutPress(t.workoutId)}
                  >
                    <YStack gap="$3">
                      <XStack ai="center" jc="space-between">
                        <YStack gap="$1">
                          <Text fontSize="$2" color="#6b7280">
                            {formatDate(t.startedAt)}
                          </Text>
                          <Text fontSize="$5" fontWeight="bold" color="#111827">
                            {t.title}
                          </Text>
                        </YStack>

                        {t.status === "completed" && (
                          <XStack
                            backgroundColor="#dcfce7"
                            px="$2"
                            py="$1"
                            borderRadius="$2"
                          >
                            <Text
                              fontSize="$1"
                              fontWeight="600"
                              color="#16a34a"
                            >
                              COMPLETED
                            </Text>
                          </XStack>
                        )}
                      </XStack>

                      <XStack gap="$4" flexWrap="wrap">
                        <XStack ai="center" gap="$2">
                          <Clock size={16} color="#6b7280" />
                          <Text fontSize="$3" color="#6b7280">
                            {formatDuration(t.durationSec)}
                          </Text>
                        </XStack>

                        {t.totalWeight > 0 && (
                          <XStack ai="center" gap="$2">
                            <TrendingUp size={16} color="#6b7280" />
                            <Text fontSize="$3" color="#6b7280">
                              {/* NEED TO CHANGE THIS TO MATCHT THE ACTUAL UNIT */}
                              {Math.round(t.totalWeight).toLocaleString()} lbs
                            </Text>
                          </XStack>
                        )}

                        <Text fontSize="$3" color="#6b7280">
                          {t.setCount} sets • {t.repCount} reps
                        </Text>
                      </XStack>

                      {t.hasNotes && (
                        <Text fontSize="$3" color="#6b7280" numberOfLines={2}>
                          Notes saved
                        </Text>
                      )}
                    </YStack>
                  </Card>
                ))}
              </YStack>
            )}
          </YStack>
        </ScrollView>
      </YStack>
    </SafeAreaView>
  );
}
