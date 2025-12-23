import type {
  CoachingFormat,
  CoachProfile,
  Profile,
} from "@/types/database.types";
import { Check, X } from "lucide-react-native";
import React from "react";
import { Switch } from "react-native";
import { Button, Card, Input, Text, TextArea, XStack, YStack } from "tamagui";

export type CoachSpecialtyId =
  | "powerlifting"
  | "strength"
  | "hypertrophy"
  | "weightlifting"
  | "general_fitness";

export type ExperienceLevelId =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "expert";

const SPECIALTY_OPTIONS: { id: CoachSpecialtyId; label: string }[] = [
  { id: "powerlifting", label: "Powerlifting" },
  { id: "strength", label: "Strength Training" },
  { id: "hypertrophy", label: "Hypertrophy" },
  { id: "weightlifting", label: "Olympic Weightlifting" },
  { id: "general_fitness", label: "General Fitness" },
];

const LEVEL_OPTIONS: { id: ExperienceLevelId; label: string }[] = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
  { id: "expert", label: "Expert" },
];

export type EditCoachProfileDraft = {
  // profiles table fields
  first_name: string;
  last_name: string;

  // coach_profiles fields
  location: string;
  biography: string;
  instagram_handle: string;
  website: string;
  certifications: string;

  years_coaching: string; // keep as string for easy input; parse later
  coaching_format: CoachingFormat | "";
  monthly_rate: string; // string for easy input; parse later
  accepting_new: boolean;

  specialties: CoachSpecialtyId[];
  athlete_levels: ExperienceLevelId[];
};

type Props = {
  profile: Profile | null;
  coachProfile: CoachProfile | null;

  draft: EditCoachProfileDraft;
  setDraft: (next: EditCoachProfileDraft) => void;

  onCancel: () => void;
  onSave: () => void; // stub for now
  saving?: boolean; // stub for now
};

function toggleInArray<T extends string>(arr: T[], value: T): T[] {
  return arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
}

export default function EditCoachProfileForm({
  profile,
  coachProfile,
  draft,
  setDraft,
  onCancel,
  onSave,
  saving,
}: Props) {
  return (
    <YStack gap="$4" p="$4" backgroundColor="#f5f5f5" f={1}>
      {/* Header actions */}
      <XStack ai="center" jc="space-between">
        <Button
          size="$3"
          chromeless
          onPress={onCancel}
          pressStyle={{ opacity: 0.7 }}
          icon={<X size={18} color="#6b7280" />}
        >
          <Text color="$gray11">Cancel</Text>
        </Button>

        <Text fontSize="$6" fontWeight="800" color="$gray12">
          Edit Profile
        </Text>

        <Button
          size="$3"
          backgroundColor="#7c3aed"
          color="white"
          onPress={onSave}
          disabled={saving}
          pressStyle={{ backgroundColor: "#6d28d9" }}
          icon={<Check size={18} color="white" />}
        >
          Save
        </Button>
      </XStack>

      {/* Basic info */}
      <Card elevate p="$4" backgroundColor="white" borderRadius="$6">
        <YStack gap="$3">
          <Text fontSize="$5" fontWeight="800" color="$gray12">
            Basics
          </Text>

          <XStack gap="$3">
            <YStack f={1} gap="$2">
              <Text color="$gray10">First name</Text>
              <Input
                value={draft.first_name}
                onChangeText={(v) => setDraft({ ...draft, first_name: v })}
                placeholder="First name"
              />
            </YStack>

            <YStack f={1} gap="$2">
              <Text color="$gray10">Last name</Text>
              <Input
                value={draft.last_name}
                onChangeText={(v) => setDraft({ ...draft, last_name: v })}
                placeholder="Last name"
              />
            </YStack>
          </XStack>

          <YStack gap="$1">
            <Text color="$gray10">Email</Text>
            <Text color="$gray12" fontWeight="600">
              {profile?.email ?? ""}
            </Text>
          </YStack>

          <YStack gap="$2">
            <Text color="$gray10">Location</Text>
            <Input
              value={draft.location}
              onChangeText={(v) => setDraft({ ...draft, location: v })}
              placeholder="City, Province/State"
            />
          </YStack>

          <YStack gap="$2">
            <Text color="$gray10">Bio</Text>
            <TextArea
              value={draft.biography}
              onChangeText={(v) => setDraft({ ...draft, biography: v })}
              placeholder="Tell athletes what you coach and what you’re about…"
              minHeight={120}
            />
          </YStack>
        </YStack>
      </Card>

      {/* Coaching */}
      <Card elevate p="$4" backgroundColor="white" borderRadius="$6">
        <YStack gap="$3">
          <Text fontSize="$5" fontWeight="800" color="$gray12">
            Coaching
          </Text>

          <XStack gap="$3">
            <YStack f={1} gap="$2">
              <Text color="$gray10">Years coaching</Text>
              <Input
                keyboardType="number-pad"
                value={draft.years_coaching}
                onChangeText={(v) =>
                  setDraft({
                    ...draft,
                    years_coaching: v.replace(/[^0-9]/g, ""),
                  })
                }
                placeholder="e.g. 5"
              />
            </YStack>

            <YStack f={1} gap="$2">
              <Text color="$gray10">Monthly rate</Text>
              <Input
                keyboardType="decimal-pad"
                value={draft.monthly_rate}
                onChangeText={(v) =>
                  setDraft({
                    ...draft,
                    monthly_rate: v.replace(/[^0-9.]/g, ""),
                  })
                }
                placeholder="e.g. 150"
              />
            </YStack>
          </XStack>

          <YStack gap="$2">
            <Text color="$gray10">Coaching format</Text>
            <XStack gap="$2" flexWrap="wrap">
              {(
                [
                  { id: "online", label: "Online" },
                  { id: "in_person", label: "In-Person" },
                  { id: "hybrid", label: "Hybrid" },
                ] as { id: CoachingFormat; label: string }[]
              ).map((opt) => {
                const active = draft.coaching_format === opt.id;
                return (
                  <Button
                    key={opt.id}
                    size="$3"
                    backgroundColor={active ? "#7c3aed" : "#f3f4f6"}
                    color={active ? "white" : "#111827"}
                    onPress={() =>
                      setDraft({ ...draft, coaching_format: opt.id })
                    }
                    pressStyle={{ opacity: 0.85 }}
                  >
                    {opt.label}
                  </Button>
                );
              })}
            </XStack>
          </YStack>

          <XStack ai="center" jc="space-between" gap="$3" flexWrap="nowrap">
            <YStack f={1} flexShrink={1} pr="$2">
              <Text fontSize="$4" fontWeight="700" color="$gray12">
                Accepting new athletes
              </Text>
              <Text fontSize="$3" color="$gray10">
                Toggle whether athletes can request coaching
              </Text>
            </YStack>

            <YStack ai="flex-end" minWidth={56}>
              <Switch
                value={draft.accepting_new}
                onValueChange={(v) => setDraft({ ...draft, accepting_new: v })}
              />
            </YStack>
          </XStack>
        </YStack>
      </Card>

      {/* Specialties */}
      <Card elevate p="$4" backgroundColor="white" borderRadius="$6">
        <YStack gap="$3">
          <Text fontSize="$5" fontWeight="800" color="$gray12">
            Specialties
          </Text>
          <Text fontSize="$3" color="$gray10">
            Choose what you coach most often
          </Text>

          <XStack gap="$2" flexWrap="wrap">
            {SPECIALTY_OPTIONS.map((opt) => {
              const active = draft.specialties.includes(opt.id);
              return (
                <Button
                  key={opt.id}
                  size="$3"
                  backgroundColor={active ? "#faf5ff" : "#f3f4f6"}
                  borderColor={active ? "#7c3aed" : "transparent"}
                  borderWidth={active ? 1 : 0}
                  onPress={() =>
                    setDraft({
                      ...draft,
                      specialties: toggleInArray(draft.specialties, opt.id),
                    })
                  }
                  pressStyle={{ opacity: 0.85 }}
                >
                  <Text color={active ? "#7c3aed" : "#111827"} fontWeight="700">
                    {opt.label}
                  </Text>
                </Button>
              );
            })}
          </XStack>
        </YStack>
      </Card>

      {/* Athlete levels */}
      <Card elevate p="$4" backgroundColor="white" borderRadius="$6">
        <YStack gap="$3">
          <Text fontSize="$5" fontWeight="800" color="$gray12">
            Athlete levels
          </Text>
          <Text fontSize="$3" color="$gray10">
            Who do you work with?
          </Text>

          <XStack gap="$2" flexWrap="wrap">
            {LEVEL_OPTIONS.map((opt) => {
              const active = draft.athlete_levels.includes(opt.id);
              return (
                <Button
                  key={opt.id}
                  size="$3"
                  backgroundColor={active ? "#faf5ff" : "#f3f4f6"}
                  borderColor={active ? "#7c3aed" : "transparent"}
                  borderWidth={active ? 1 : 0}
                  onPress={() =>
                    setDraft({
                      ...draft,
                      athlete_levels: toggleInArray(
                        draft.athlete_levels,
                        opt.id
                      ),
                    })
                  }
                  pressStyle={{ opacity: 0.85 }}
                >
                  <Text color={active ? "#7c3aed" : "#111827"} fontWeight="700">
                    {opt.label}
                  </Text>
                </Button>
              );
            })}
          </XStack>
        </YStack>
      </Card>

      {/* Links */}
      <Card elevate p="$4" backgroundColor="white" borderRadius="$6">
        <YStack gap="$3">
          <Text fontSize="$5" fontWeight="800" color="$gray12">
            Links
          </Text>

          <YStack gap="$2">
            <Text color="$gray10">Instagram</Text>
            <Input
              value={draft.instagram_handle}
              onChangeText={(v) => setDraft({ ...draft, instagram_handle: v })}
              placeholder="@handle (no @ needed)"
              autoCapitalize="none"
            />
          </YStack>

          <YStack gap="$2">
            <Text color="$gray10">Website</Text>
            <Input
              value={draft.website}
              onChangeText={(v) => setDraft({ ...draft, website: v })}
              placeholder="your-site.com"
              autoCapitalize="none"
            />
          </YStack>

          <YStack gap="$2">
            <Text color="$gray10">Certifications</Text>
            <TextArea
              value={draft.certifications}
              onChangeText={(v) => setDraft({ ...draft, certifications: v })}
              placeholder="One per line (or comma-separated)"
              minHeight={100}
            />
          </YStack>
        </YStack>
      </Card>

      {/* Bottom padding */}
      <YStack h={24} />
    </YStack>
  );
}
