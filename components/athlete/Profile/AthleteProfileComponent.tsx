import {
  Award,
  Calendar,
  Edit,
  Ruler,
  Scale,
  Settings,
  TrendingUp,
  User,
} from "lucide-react-native";
import React, { useMemo } from "react";
import { RefreshControl, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Text, XStack, YStack } from "tamagui";

export type ProfileRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  avatar_url?: string | null;
  last_seen_at?: string | null;
  is_active?: number | null; // sqlite 0/1
  created_at?: string | null;
};

export type AthleteProfileRow = {
  id: string;
  date_of_birth?: string | null;
  gender?: string | null;
  height_cm?: number | null;
  weight_unit?: string | null; // 'lbs' | 'kg' etc
  distance_unit?: string | null;
  experience_level?: string | null;
  goals_json?: string | null; // JSON array string
  federation?: string | null;
  country?: string | null;
  biography?: string | null;
  weight_class?: string | null;
  primary_sport?: string | null;
  instagram_handle?: string | null;
};

export type PersonalRecordWithExercise = {
  id: string;
  achieved_at: string;
  weight_lbs: number;
  reps: number;
  exercise?: { name?: string | null } | null;
};

type Props = {
  profile: ProfileRow | null;
  athleteProfile: AthleteProfileRow | null;

  refreshing: boolean;
  onRefresh: () => Promise<void>;

  handleSettingsPress: () => void;
  handleEditProfile: () => void;

  // fake for now
  stats: { totalWorkouts: number; totalVolume: string };
  topPRs: PersonalRecordWithExercise[];
};

function safeJsonStringArray(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}

function calcAge(dobIso: string | null | undefined): number | null {
  if (!dobIso) return null;
  const d = new Date(dobIso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age >= 0 ? age : null;
}

function getExperienceLevelDisplay(s: string | null | undefined) {
  const map: Record<string, string> = {
    beginner: "Beginner",
    intermediate: "Intermediate",
    advanced: "Advanced",
    expert: "Expert",
  };
  if (!s) return "—";
  return map[s] || s;
}

function getGenderDisplay(s: string | null | undefined) {
  const map: Record<string, string> = {
    male: "Male",
    female: "Female",
    other: "Other",
  };
  if (!s) return "—";
  return map[s.toLowerCase()] || s;
}

function formatHeight(heightCm: number | null | undefined) {
  if (heightCm == null) return "—";
  // display both
  const inches = heightCm / 2.54;
  const ft = Math.floor(inches / 12);
  const inch = Math.round(inches % 12);
  return `${Math.round(heightCm)} cm (${ft}'${inch}")`;
}

export default function AthleteProfileComponent({
  profile,
  athleteProfile,
  refreshing,
  onRefresh,
  handleSettingsPress,
  handleEditProfile,
  stats,
  topPRs,
}: Props) {
  const fullName = useMemo(() => {
    const first = profile?.first_name?.trim() ?? "";
    const last = profile?.last_name?.trim() ?? "";
    return `${first} ${last}`.trim() || "User";
  }, [profile?.first_name, profile?.last_name]);

  const age = useMemo(
    () => calcAge(athleteProfile?.date_of_birth),
    [athleteProfile?.date_of_birth]
  );

  const goals = useMemo(
    () => safeJsonStringArray(athleteProfile?.goals_json),
    [athleteProfile?.goals_json]
  );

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
            <XStack ai="center" jc="space-between">
              <Text fontSize="$8" fontWeight="bold" color="$gray12">
                Profile
              </Text>

              <XStack gap="$2">
                <Button
                  size="$3"
                  chromeless
                  onPress={handleEditProfile}
                  pressStyle={{ opacity: 0.7 }}
                  icon={<Edit size={22} color="#6b7280" />}
                />
                <Button
                  size="$3"
                  chromeless
                  onPress={handleSettingsPress}
                  pressStyle={{ opacity: 0.7 }}
                  icon={<Settings size={22} color="#6b7280" />}
                />
              </XStack>
            </XStack>

            {/* User Info Card */}
            <Card elevate size="$4" p="$5" backgroundColor="white">
              <YStack ai="center" gap="$3">
                <YStack
                  w={80}
                  h={80}
                  borderRadius="$12"
                  backgroundColor="#7c3aed"
                  ai="center"
                  jc="center"
                >
                  <User size={40} color="white" />
                </YStack>

                <YStack ai="center" gap="$1">
                  <Text fontSize="$7" fontWeight="bold" color="$gray12">
                    {fullName}
                  </Text>

                  <Text fontSize="$4" color="$gray10">
                    {getExperienceLevelDisplay(
                      athleteProfile?.experience_level
                    )}{" "}
                    Lifter
                  </Text>

                  {age != null ? (
                    <Text fontSize="$3" color="$gray10">
                      {age} years old
                    </Text>
                  ) : null}
                </YStack>
              </YStack>
            </Card>

            {/* Stats Overview (fake for now) */}
            <YStack gap="$3">
              <Text fontSize="$5" fontWeight="bold" color="$gray12">
                Stats Overview
              </Text>
              <XStack gap="$3">
                <Card elevate f={1} p="$4" backgroundColor="white">
                  <YStack gap="$2" ai="center">
                    <Text fontSize="$7" fontWeight="bold" color="#7c3aed">
                      {stats.totalWorkouts}
                    </Text>
                    <Text fontSize="$3" color="$gray10" textAlign="center">
                      Workouts
                    </Text>
                  </YStack>
                </Card>
                <Card elevate f={1} p="$4" backgroundColor="white">
                  <YStack gap="$2" ai="center">
                    <Text fontSize="$7" fontWeight="bold" color="#7c3aed">
                      {stats.totalVolume}
                    </Text>
                    <Text fontSize="$3" color="$gray10" textAlign="center">
                      Total Volume
                    </Text>
                  </YStack>
                </Card>
              </XStack>
            </YStack>

            {/* Body Stats */}
            {athleteProfile ? (
              <YStack gap="$3">
                <XStack ai="center" gap="$2">
                  <TrendingUp size={20} color="#7c3aed" />
                  <Text fontSize="$5" fontWeight="bold" color="$gray12">
                    Body Stats
                  </Text>
                </XStack>

                <Card elevate size="$4" p="$4" backgroundColor="white">
                  <YStack gap="$3">
                    <XStack ai="center" jc="space-between">
                      <XStack ai="center" gap="$2">
                        <Ruler size={18} color="#9ca3af" />
                        <Text fontSize="$4" color="$gray11">
                          Height
                        </Text>
                      </XStack>
                      <Text fontSize="$5" fontWeight="bold" color="$gray12">
                        {formatHeight(athleteProfile.height_cm)}
                      </Text>
                    </XStack>

                    <XStack ai="center" jc="space-between">
                      <XStack ai="center" gap="$2">
                        <Calendar size={18} color="#9ca3af" />
                        <Text fontSize="$4" color="$gray11">
                          Gender
                        </Text>
                      </XStack>
                      <Text fontSize="$5" fontWeight="bold" color="$gray12">
                        {getGenderDisplay(athleteProfile.gender)}
                      </Text>
                    </XStack>

                    <XStack ai="center" jc="space-between">
                      <XStack ai="center" gap="$2">
                        <Scale size={18} color="#9ca3af" />
                        <Text fontSize="$4" color="$gray11">
                          Weight Unit
                        </Text>
                      </XStack>
                      <Text fontSize="$5" fontWeight="bold" color="$gray12">
                        {athleteProfile.weight_unit ?? "—"}
                      </Text>
                    </XStack>
                  </YStack>
                </Card>
              </YStack>
            ) : null}

            {/* Goals */}
            {goals.length > 0 ? (
              <YStack gap="$3">
                <Text fontSize="$5" fontWeight="bold" color="$gray12">
                  Your Goals
                </Text>

                <Card elevate size="$4" p="$4" backgroundColor="white">
                  <YStack gap="$2">
                    {goals.map((goal, index) => (
                      <XStack key={`${goal}-${index}`} ai="center" gap="$2">
                        <YStack
                          w={8}
                          h={8}
                          borderRadius="$10"
                          backgroundColor="#7c3aed"
                        />
                        <Text fontSize="$4" color="$gray11">
                          {goal.charAt(0).toUpperCase() +
                            goal.slice(1).replace(/_/g, " ")}
                        </Text>
                      </XStack>
                    ))}
                  </YStack>
                </Card>
              </YStack>
            ) : null}

            {/* PRs (fake/empty-friendly) */}
            <YStack gap="$3">
              <XStack ai="center" gap="$2">
                <Award size={20} color="#7c3aed" />
                <Text fontSize="$5" fontWeight="bold" color="$gray12">
                  Personal Records
                </Text>
              </XStack>

              {topPRs.length === 0 ? (
                <Card elevate size="$4" p="$5" backgroundColor="#faf5ff">
                  <YStack ai="center" gap="$3">
                    <Award size={40} color="#7c3aed" />
                    <YStack ai="center" gap="$1">
                      <Text
                        fontSize="$4"
                        fontWeight="bold"
                        color="$gray12"
                        textAlign="center"
                      >
                        Track Your PRs
                      </Text>
                      <Text fontSize="$3" color="$gray10" textAlign="center">
                        Start logging workouts to track your personal records
                      </Text>
                    </YStack>
                  </YStack>
                </Card>
              ) : (
                <Card elevate size="$4" p="$4" backgroundColor="white">
                  <YStack gap="$3">
                    {topPRs.map((pr, index) => (
                      <XStack
                        key={pr.id}
                        ai="center"
                        jc="space-between"
                        pb="$3"
                        borderBottomWidth={index < topPRs.length - 1 ? 1 : 0}
                        borderBottomColor="$gray5"
                      >
                        <YStack f={1} gap="$1">
                          <XStack ai="center" gap="$2">
                            <XStack
                              backgroundColor="#fef3c7"
                              width={28}
                              height={28}
                              borderRadius="$10"
                              ai="center"
                              jc="center"
                            >
                              <Award size={16} color="#f59e0b" />
                            </XStack>
                            <Text
                              fontSize="$4"
                              fontWeight="600"
                              color="$gray12"
                            >
                              {pr.exercise?.name || "Unknown Exercise"}
                            </Text>
                          </XStack>
                          <Text fontSize="$2" color="$gray10" ml="$8">
                            {new Date(pr.achieved_at).toLocaleDateString()}
                          </Text>
                        </YStack>

                        <YStack ai="flex-end">
                          <Text fontSize="$5" fontWeight="bold" color="#7c3aed">
                            {pr.weight_lbs} lbs
                          </Text>
                          <Text fontSize="$2" color="$gray10">
                            {pr.reps} {pr.reps === 1 ? "rep" : "reps"}
                          </Text>
                        </YStack>
                      </XStack>
                    ))}
                  </YStack>
                </Card>
              )}
            </YStack>

            {/* Account */}
            <YStack gap="$3">
              <Text fontSize="$5" fontWeight="bold" color="$gray12">
                Account
              </Text>
              <Card elevate size="$4" p="$4" backgroundColor="white">
                <YStack gap="$3">
                  <XStack ai="center" jc="space-between">
                    <Text fontSize="$4" color="$gray11">
                      Email
                    </Text>
                    <Text fontSize="$4" fontWeight="500" color="$gray12">
                      {profile?.email ?? ""}
                    </Text>
                  </XStack>

                  <XStack ai="center" jc="space-between">
                    <Text fontSize="$4" color="$gray11">
                      Member Since
                    </Text>
                    <Text fontSize="$4" fontWeight="500" color="$gray12">
                      {profile?.created_at
                        ? new Date(profile.created_at).toLocaleDateString(
                            "en-US",
                            {
                              month: "short",
                              year: "numeric",
                            }
                          )
                        : "N/A"}
                    </Text>
                  </XStack>
                </YStack>
              </Card>
            </YStack>

            <YStack h={20} />
          </YStack>
        </ScrollView>
      </YStack>
    </SafeAreaView>
  );
}
