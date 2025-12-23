import type { AthleteProfile, Profile } from "@/types/database.types";
import { Check, X } from "lucide-react-native";
import React from "react";
import { Button, Card, Input, Text, TextArea, XStack, YStack } from "tamagui";

export type ExperienceLevelId =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "expert";

export type EditAthleteProfileDraft = {
  // profiles
  first_name: string;
  last_name: string;

  // athlete_profiles
  date_of_birth: string; // ISO or YYYY-MM-DD
  gender: string;
  height_cm: string;
  weight_unit: string;
  distance_unit: string;
  experience_level: ExperienceLevelId | "";
  goals: string[]; // we’ll JSON stringify later
  federation: string;
  country: string;
  biography: string;
  weight_class: string;
  primary_sport: string;
  instagram_handle: string;
};

type Props = {
  profile: Profile | null;
  athleteProfile: AthleteProfile | null;

  draft: EditAthleteProfileDraft;
  setDraft: (next: EditAthleteProfileDraft) => void;

  onCancel: () => void;
  onSave: () => void;
  saving?: boolean;
};

export default function EditAthleteProfileForm({
  profile,
  draft,
  setDraft,
  onCancel,
  onSave,
  saving,
}: Props) {
  return (
    <YStack gap="$4" p="$4" backgroundColor="#f5f5f5" f={1}>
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
              />
            </YStack>

            <YStack f={1} gap="$2">
              <Text color="$gray10">Last name</Text>
              <Input
                value={draft.last_name}
                onChangeText={(v) => setDraft({ ...draft, last_name: v })}
              />
            </YStack>
          </XStack>

          {/* Email shown, not editable */}
          <YStack gap="$1">
            <Text color="$gray10">Email</Text>
            <Text color="$gray12" fontWeight="600">
              {profile?.email ?? ""}
            </Text>
          </YStack>

          <XStack gap="$3">
            <YStack f={1} gap="$2">
              <Text color="$gray10">Date of birth</Text>
              <Input
                value={draft.date_of_birth}
                onChangeText={(v) => setDraft({ ...draft, date_of_birth: v })}
                placeholder="YYYY-MM-DD"
              />
            </YStack>

            <YStack f={1} gap="$2">
              <Text color="$gray10">Gender</Text>
              <Input
                value={draft.gender}
                onChangeText={(v) => setDraft({ ...draft, gender: v })}
                placeholder="male/female/other"
              />
            </YStack>
          </XStack>

          <XStack gap="$3">
            <YStack f={1} gap="$2">
              <Text color="$gray10">Height (cm)</Text>
              <Input
                keyboardType="decimal-pad"
                value={draft.height_cm}
                onChangeText={(v) =>
                  setDraft({ ...draft, height_cm: v.replace(/[^0-9.]/g, "") })
                }
                placeholder="e.g. 178"
              />
            </YStack>

            <YStack f={1} gap="$2">
              <Text color="$gray10">Weight unit</Text>
              <Input
                value={draft.weight_unit}
                onChangeText={(v) => setDraft({ ...draft, weight_unit: v })}
                placeholder="lbs/kg"
              />
            </YStack>
          </XStack>

          <YStack gap="$2">
            <Text color="$gray10">Bio</Text>
            <TextArea
              value={draft.biography}
              onChangeText={(v) => setDraft({ ...draft, biography: v })}
              placeholder="Tell us about your training…"
              minHeight={110}
            />
          </YStack>
        </YStack>
      </Card>

      <Card elevate p="$4" backgroundColor="white" borderRadius="$6">
        <YStack gap="$3">
          <Text fontSize="$5" fontWeight="800" color="$gray12">
            Extra
          </Text>

          <XStack gap="$3">
            <YStack f={1} gap="$2">
              <Text color="$gray10">Country</Text>
              <Input
                value={draft.country}
                onChangeText={(v) => setDraft({ ...draft, country: v })}
              />
            </YStack>
            <YStack f={1} gap="$2">
              <Text color="$gray10">Federation</Text>
              <Input
                value={draft.federation}
                onChangeText={(v) => setDraft({ ...draft, federation: v })}
              />
            </YStack>
          </XStack>

          <XStack gap="$3">
            <YStack f={1} gap="$2">
              <Text color="$gray10">Primary sport</Text>
              <Input
                value={draft.primary_sport}
                onChangeText={(v) => setDraft({ ...draft, primary_sport: v })}
              />
            </YStack>
            <YStack f={1} gap="$2">
              <Text color="$gray10">Weight class</Text>
              <Input
                value={draft.weight_class}
                onChangeText={(v) => setDraft({ ...draft, weight_class: v })}
              />
            </YStack>
          </XStack>

          <YStack gap="$2">
            <Text color="$gray10">Instagram</Text>
            <Input
              value={draft.instagram_handle}
              onChangeText={(v) => setDraft({ ...draft, instagram_handle: v })}
              placeholder="@handle"
              autoCapitalize="none"
            />
          </YStack>
        </YStack>
      </Card>

      <YStack h={24} />
    </YStack>
  );
}
