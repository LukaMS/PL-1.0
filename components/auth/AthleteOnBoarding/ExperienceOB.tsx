
import { Keyboard } from "react-native";
import { Button, Text, YStack } from "tamagui";

type ExperienceId = "beginner" | "intermediate" | "advanced" | "expert";
type ExperienceState = ExperienceId | "";
type ExperienceLevel = { id: ExperienceId; label: string; desc: string }

type AthleteInfoProps = {
    experience: ExperienceState;
    setExperience: (v: ExperienceState) => void;
    experienceLevels: readonly ExperienceLevel[];
}
export default function ExperienceOB(
    {
        experience,
        setExperience,
        experienceLevels,
    }: AthleteInfoProps
) {

    return (
        <YStack gap="$4" onPress={() => {
            Keyboard.dismiss()
        }}>
            <YStack gap="$4">
                <YStack ai="center" gap="$2" mb="$2">
                    <Text fontSize="$8" fontWeight="bold" color="#7c3aed">
                        Lifting Experience
                    </Text>
                    <Text fontSize="$3" color="$gray10" textAlign="center">
                        How long have you been powerlifting?
                    </Text>
                </YStack>

                <YStack gap="$3">
                    {experienceLevels.map((level) => (
                        <Button
                            key={level.id}
                            size="$5"
                            backgroundColor={experience === level.id ? '#7c3aed' : 'white'}
                            color={experience === level.id ? 'white' : '$gray11'}
                            borderColor="#e9d5ff"
                            borderWidth={2}
                            onPress={() => setExperience(level.id)}
                            pressStyle={{ opacity: 0.8 }}
                            jc="flex-start"
                        >
                            <YStack ai="flex-start" gap="$1">
                                <Text
                                    fontSize="$5"
                                    fontWeight="bold"
                                    color={experience === level.id ? 'white' : '$gray12'}
                                >
                                    {level.label}
                                </Text>
                                <Text
                                    fontSize="$2"
                                    color={experience === level.id ? 'white' : '$gray10'}
                                >
                                    {level.desc}
                                </Text>
                            </YStack>
                        </Button>
                    ))}
                </YStack>
            </YStack>
        </YStack>

    );
}