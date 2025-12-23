import React from "react";
import { Keyboard } from "react-native";
import { Button, Input, Text, TextArea, XStack, YStack } from "tamagui";

type Gender = "Male" | "Female" | "Other" | "";

type PersonalOBProps = {
  biography: string;
  setBiography: (v: string) => void;

  location: string;
  setLocation: (v: string) => void;

  instagramHandle: string;
  setInstagramHandle: (v: string) => void;

  website: string;
  setWebsite: (v: string) => void;

  certifications: string;
  setCertifications: (v: string) => void;

  gender: Gender;
  setGender: (v: Gender) => void;
};

export default function PersonalOB({
  biography,
  setBiography,
  location,
  setLocation,
  instagramHandle,
  setInstagramHandle,
  website,
  setWebsite,
  certifications,
  setCertifications,
  gender,
  setGender
}: PersonalOBProps) {
  return (
    <YStack gap="$4" onPress={() => Keyboard.dismiss()}>
      <YStack ai="center" gap="$2" mb="$2">
        <Text fontSize="$8" fontWeight="bold" color="#7c3aed">
          Personal Info
        </Text>
        <Text fontSize="$3" color="$gray10" textAlign="center">
          Help athletes learn who you are.
        </Text>
      </YStack>
      <YStack gap="$2">
        <Text color="$gray11" fontSize="$3">
          Gender
        </Text>
        <XStack gap="$3">
          <Button
            f={1}
            size="$4"
            backgroundColor={gender === 'Male' ? '#7c3aed' : 'white'}
            color={gender === 'Male' ? 'white' : '$gray11'}
            borderColor="#e9d5ff"
            borderWidth={1}
            onPress={() => setGender('Male')}
            pressStyle={{ opacity: 0.8 }}
          >
            Male
          </Button>
          <Button
            f={1}
            size="$4"
            backgroundColor={gender === 'Female' ? '#7c3aed' : 'white'}
            color={gender === 'Female' ? 'white' : '$gray11'}
            borderColor="#e9d5ff"
            borderWidth={1}
            onPress={() => setGender('Female')}
            pressStyle={{ opacity: 0.8 }}
          >
            Female
          </Button>
          <Button
            f={1}
            size="$4"
            backgroundColor={gender === 'Other' ? '#7c3aed' : 'white'}
            color={gender === 'Other' ? 'white' : '$gray11'}
            borderColor="#e9d5ff"
            borderWidth={1}
            onPress={() => setGender('Other')}
            pressStyle={{ opacity: 0.8 }}
          >
            Other
          </Button>
        </XStack>
      </YStack>
      {/* Bio */}
      <YStack gap="$2">
        <Text fontSize="$4" fontWeight="bold" color="$gray12">
          Bio
        </Text>
        <TextArea
          value={biography}
          onChangeText={setBiography}
          placeholder="Tell athletes about your coaching style, background, and what you specialize in..."
          minHeight={120}
          backgroundColor="white"
          borderColor="#e9d5ff"
          borderWidth={2}
        />
        <Text fontSize="$2" color="$gray10">
          Keep it short and clear (2–6 sentences is perfect).
        </Text>
      </YStack>

      {/* Location */}
      <YStack gap="$2">
        <Text fontSize="$4" fontWeight="bold" color="$gray12">
          Location
        </Text>
        <Input
          value={location}
          onChangeText={setLocation}
          placeholder="e.g., Hamilton, ON"
          backgroundColor="white"
          borderColor="#e9d5ff"
          borderWidth={2}
          autoCapitalize="words"
        />
      </YStack>

      {/* Instagram */}
      <YStack gap="$2">
        <Text fontSize="$4" fontWeight="bold" color="$gray12">
          Instagram handle
        </Text>
        <Input
          value={instagramHandle}
          onChangeText={(v) => setInstagramHandle(v.replace(/\s/g, ""))}
          placeholder="e.g., @coachname"
          backgroundColor="white"
          borderColor="#e9d5ff"
          borderWidth={2}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text fontSize="$2" color="$gray10">
          Optional. Include “@” if you want.
        </Text>
      </YStack>

      {/* Website */}
      <YStack gap="$2">
        <Text fontSize="$4" fontWeight="bold" color="$gray12">
          Website
        </Text>
        <Input
          value={website}
          onChangeText={(v) => setWebsite(v.trim())}
          placeholder="e.g., https://yourcoaching.com"
          backgroundColor="white"
          borderColor="#e9d5ff"
          borderWidth={2}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text fontSize="$2" color="$gray10">
          Optional. Include the full link if you can.
        </Text>
      </YStack>

      {/* Certifications */}
      <YStack gap="$2">
        <Text fontSize="$4" fontWeight="bold" color="$gray12">
          Certifications
        </Text>
        <TextArea
          value={certifications}
          onChangeText={setCertifications}
          placeholder="e.g., NCCP Level 1 • CSCS • Precision Nutrition..."
          minHeight={90}
          backgroundColor="white"
          borderColor="#e9d5ff"
          borderWidth={2}
        />
        <Text fontSize="$2" color="$gray10">
          Optional. List credentials separated by commas or bullet-like dots.
        </Text>
      </YStack>
    </YStack>
  );
}
