import { Button, Input, Text, TextArea, XStack, YStack } from "tamagui";

type sport = "Powerlifting" | "Bodybuilding" | "Other" | "";

type SportInfoProps = {
  federation: string;
  weightClass: string;
  biography: string;
  instagramHandle: string;
  primarySport: sport;
  setFederation: (v: string) => void;
  setWeightClass: (v: string) => void;
  setBiography: (v: string) => void;
  setInstagramHandle: (v: string) => void;
  setPrimarySport: (v: sport) => void;
};

export default function SportInfoOB({
  federation,
  weightClass,
  biography,
  instagramHandle,
  primarySport,
  setFederation,
  setWeightClass,
  setBiography,
  setInstagramHandle,
  setPrimarySport,
}: SportInfoProps) {
  return (
    <YStack gap="$4">
      <YStack ai="center" gap="$2" mb="$2">
        <Text fontSize="$8" fontWeight="bold" color="#7c3aed">
          Your Sport Profile
        </Text>
        <Text fontSize="$3" color="$gray10" textAlign="center">
          Share how you train and compete
        </Text>
      </YStack>

      {/* Federation */}
      <YStack gap="$2">
        <Text color="$gray11" fontSize="$3">
            Federation (Optional)
        </Text>
        <Input
          size="$4"
          placeholder="CPU"
          value={federation}
          onChangeText={setFederation}
          autoCapitalize="none"
          autoCorrect={false}
          borderColor="#e9d5ff"
          focusStyle={{ borderColor: "#7c3aed" }}
        />
      </YStack>

      {/* Weight Class */}
      <YStack gap="$2">
        <Text color="$gray11" fontSize="$3">
          Weight Class (Optional)
        </Text>
        <Input
          size="$4"
          placeholder='e.g. "83 kg" or "185 lbs"'
          value={weightClass}
          onChangeText={setWeightClass}
          autoCapitalize="none"
          borderColor="#e9d5ff"
          focusStyle={{ borderColor: "#7c3aed" }}
        />
      </YStack>

      {/* Primary Sport */}
      <YStack gap="$2">
        <Text color="$gray11" fontSize="$3">
          Primary Sport (Optional)
        </Text>
        <XStack gap="$2" flexWrap="wrap">
          <Button
            size="$3"
            backgroundColor={primarySport === "Powerlifting" ? "#7c3aed" : "white"}
            color={primarySport === "Powerlifting" ? "white" : "$gray11"}
            borderColor="#e9d5ff"
            borderWidth={1}
            onPress={() => setPrimarySport("Powerlifting")}
            pressStyle={{ opacity: 0.8 }}
          >
            Powerlifting
          </Button>
          <Button
            size="$3"
            backgroundColor={primarySport === "Bodybuilding" ? "#7c3aed" : "white"}
            color={primarySport === "Bodybuilding" ? "white" : "$gray11"}
            borderColor="#e9d5ff"
            borderWidth={1}
            onPress={() => setPrimarySport("Bodybuilding")}
            pressStyle={{ opacity: 0.8 }}
          >
            Bodybuilding
          </Button>
          <Button
            size="$3"
            backgroundColor={primarySport === "Other" ? "#7c3aed" : "white"}
            color={primarySport === "Other" ? "white" : "$gray11"}
            borderColor="#e9d5ff"
            borderWidth={1}
            onPress={() => setPrimarySport("Other")}
            pressStyle={{ opacity: 0.8 }}
          >
            Other
          </Button>
        </XStack>
      </YStack>

      {/* Biography */}
      <YStack gap="$2">
        <Text color="$gray11" fontSize="$3">
          Biography (Optional)
        </Text>
        <TextArea
          size="$4"
          placeholder="Tell us about your training history, goals, and competition experience..."
          value={biography}
          onChangeText={setBiography}
          numberOfLines={4}
          borderColor="#e9d5ff"
          focusStyle={{ borderColor: "#7c3aed" }}
        />
      </YStack>

      {/* Instagram Handle */}
      <YStack gap="$2">
        <Text color="$gray11" fontSize="$3">
          Instagram Handle (Optional)
        </Text>
        <Input
          size="$4"
          placeholder="@yourhandle"
          value={instagramHandle}
          onChangeText={setInstagramHandle}
          autoCapitalize="none"
          autoCorrect={false}
          borderColor="#e9d5ff"
          focusStyle={{ borderColor: "#7c3aed" }}
        />
      </YStack>
    </YStack>
  );
}
