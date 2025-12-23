import React from "react";
import { Keyboard } from "react-native";
import { Button, Input, Switch, Text, XStack, YStack } from "tamagui";

export type CoachingFormat = "online" | "in_person" | "hybrid";
export type CoachSpecialtyId =
  | "powerlifting"
  | "strength"
  | "hypertrophy"
  | "weightlifting"
  | "general_fitness";
export type CoachAthleteLevelId = "beginner" | "intermediate" | "advanced" | "expert";

type SpecialtyOption = { id: CoachSpecialtyId; label: string };
type LevelOption = { id: CoachAthleteLevelId; label: string };
type FormatOption = { id: CoachingFormat; label: string; desc: string };

type CoachInfoOBProps = {
  yearsCoaching: string;
  setYearsCoaching: (v: string) => void;

  coachingFormat: CoachingFormat;
  setCoachingFormat: (v: CoachingFormat) => void;

  acceptingNewAthletes: boolean;
  setAcceptingNewAthletes: (v: boolean) => void;

  specialties: CoachSpecialtyId[];
  toggleSpecialty: (id: CoachSpecialtyId) => void;

  athleteLevels: CoachAthleteLevelId[];
  toggleAthleteLevel: (id: CoachAthleteLevelId) => void;

  monthlyRate: string;
  setMonthlyRate: (v: string) => void;

  specialtyOptions: readonly SpecialtyOption[];
  levelOptions: readonly LevelOption[];
};

const formatOptions: readonly FormatOption[] = [
  { id: "online", label: "Online", desc: "Coaching remotely with check-ins" },
  { id: "in_person", label: "In Person", desc: "Train together on-site" },
  { id: "hybrid", label: "Hybrid", desc: "A mix of online + in-person" },
] as const;

export default function CoachInfoOB({
  yearsCoaching,
  setYearsCoaching,
  coachingFormat,
  setCoachingFormat,
  acceptingNewAthletes,
  setAcceptingNewAthletes,
  specialties,
  toggleSpecialty,
  athleteLevels,
  toggleAthleteLevel,
  monthlyRate,
  setMonthlyRate,
  specialtyOptions,
  levelOptions,
}: CoachInfoOBProps) {
  return (
      <YStack gap="$4" onPress={() => Keyboard.dismiss()}>
        <YStack ai="center" gap="$2" mb="$2">
          <Text fontSize="$8" fontWeight="bold" color="#7c3aed">
            Coaching Info
          </Text>
          <Text fontSize="$3" color="$gray10" textAlign="center">
            Tell athletes what you offer.
          </Text>
        </YStack>

        {/* Years coaching */}
        <YStack gap="$2">
          <Text fontSize="$4" fontWeight="bold" color="$gray12">
            Years coaching
          </Text>
          <Input
            value={yearsCoaching}
            onChangeText={setYearsCoaching}
            keyboardType="numeric"
            placeholder="e.g., 3"
            backgroundColor="white"
            borderColor="#e9d5ff"
            borderWidth={2}
          />
        </YStack>

        {/* Monthly rate */}
        <YStack gap="$2">
          <Text fontSize="$4" fontWeight="bold" color="$gray12">
            Monthly rate
          </Text>
          <Input
            value={monthlyRate}
            onChangeText={setMonthlyRate}
            keyboardType="numeric"
            placeholder="e.g., 150"
            backgroundColor="white"
            borderColor="#e9d5ff"
            borderWidth={2}
          />
        </YStack>

        {/* Accepting new athletes */}
        <XStack
          ai="center"
          jc="space-between"
          gap="$3"
          p="$3"
          minHeight={72}
          borderRadius="$4"
          backgroundColor="white"
          borderColor="#e9d5ff"
          borderWidth={2}
        >
          <YStack f={1} flexShrink={1}>
            <Text fontSize="$4" fontWeight="bold" color="$gray12" numberOfLines={1}>
              Accepting new athletes
            </Text>
            <Text fontSize="$2" color="$gray10" flexShrink={1}>
              Toggle if you&apos;re currently taking clients.
            </Text>
          </YStack>

          {/* keep it inside the border */}
          <XStack ai="center" flexShrink={0}>
            <Switch
              checked={acceptingNewAthletes}
              onCheckedChange={setAcceptingNewAthletes}
            >
              <Switch.Thumb />
            </Switch>
          </XStack>
        </XStack>

        {/* Coaching format */}
        <YStack gap="$2" mt="$2">
          <Text fontSize="$4" fontWeight="bold" color="$gray12">
            Coaching format
          </Text>

          <YStack gap="$3">
            {formatOptions.map((opt) => (
              <Button
                key={opt.id}
                size="$5"
                backgroundColor={coachingFormat === opt.id ? "#7c3aed" : "white"}
                color={coachingFormat === opt.id ? "white" : "$gray11"}
                borderColor="#e9d5ff"
                borderWidth={2}
                onPress={() => setCoachingFormat(opt.id)}
                pressStyle={{ opacity: 0.8 }}
                jc="flex-start"
              >
                <YStack ai="flex-start" gap="$1">
                  <Text
                    fontSize="$5"
                    fontWeight="bold"
                    color={coachingFormat === opt.id ? "white" : "$gray12"}
                  >
                    {opt.label}
                  </Text>
                  <Text
                    fontSize="$2"
                    color={coachingFormat === opt.id ? "white" : "$gray10"}
                  >
                    {opt.desc}
                  </Text>
                </YStack>
              </Button>
            ))}
          </YStack>
        </YStack>

        {/* Specialties */}
        <YStack gap="$2" mt="$2">
          <Text fontSize="$4" fontWeight="bold" color="$gray12">
            Specialties
          </Text>
          <Text fontSize="$2" color="$gray10">
            Pick all that apply.
          </Text>

          <YStack gap="$3">
            {specialtyOptions.map((s) => {
              const selected = specialties.includes(s.id);
              return (
                <Button
                  key={s.id}
                  size="$5"
                  backgroundColor={selected ? "#7c3aed" : "white"}
                  color={selected ? "white" : "$gray11"}
                  borderColor="#e9d5ff"
                  borderWidth={2}
                  onPress={() => toggleSpecialty(s.id)}
                  pressStyle={{ opacity: 0.8 }}
                  jc="flex-start"
                >
                  <Text
                    fontSize="$5"
                    fontWeight="bold"
                    color={selected ? "white" : "$gray12"}
                  >
                    {s.label}
                  </Text>
                </Button>
              );
            })}
          </YStack>
        </YStack>

        {/* Athlete levels */}
        <YStack gap="$2" mt="$2">
          <Text fontSize="$4" fontWeight="bold" color="$gray12">
            Athlete levels you coach
          </Text>
          <Text fontSize="$2" color="$gray10">
            Pick all that apply.
          </Text>

          <YStack gap="$3">
            {levelOptions.map((lvl) => {
              const selected = athleteLevels.includes(lvl.id);
              return (
                <Button
                  key={lvl.id}
                  size="$5"
                  backgroundColor={selected ? "#7c3aed" : "white"}
                  color={selected ? "white" : "$gray11"}
                  borderColor="#e9d5ff"
                  borderWidth={2}
                  onPress={() => toggleAthleteLevel(lvl.id)}
                  pressStyle={{ opacity: 0.8 }}
                  jc="flex-start"
                >
                  <Text
                    fontSize="$5"
                    fontWeight="bold"
                    color={selected ? "white" : "$gray12"}
                  >
                    {lvl.label}
                  </Text>
                </Button>
              );
            })}
          </YStack>
        </YStack>
      </YStack>
  );
}
