
import { Keyboard } from "react-native";
import { Button, Text, XStack, YStack } from "tamagui";

type ExperienceId = "beginner" | "intermediate" | "advanced" | "expert";
type GoalOption = { id: string; label: string; icon: string };

type AthleteInfoProps = {
    goals: string[];
    setGoals: (v: string[]) => void;
    goalOptions: readonly GoalOption[];
    toggleGoal: (v: string) => void;
}

export default function GoalOB(
    {
        goals,
        setGoals,
        toggleGoal,
        goalOptions,
    }: AthleteInfoProps
) {

    return (
        <YStack gap="$4" onPress={() => {
            Keyboard.dismiss()
        }}>
            <YStack gap="$4">
                <YStack ai="center" gap="$2" mb="$2">
                    <Text fontSize="$8" fontWeight="bold" color="#7c3aed">
                        Your Goals
                    </Text>
                    <Text fontSize="$3" color="$gray10" textAlign="center">
                        Select all that apply
                    </Text>
                </YStack>

                <YStack gap="$3">
                    {goalOptions.map((goal) => (
                        <Button
                            key={goal.id}
                            size="$5"
                            backgroundColor={goals.includes(goal.id) ? '#7c3aed' : 'white'}
                            color={goals.includes(goal.id) ? 'white' : '$gray11'}
                            borderColor="#e9d5ff"
                            borderWidth={2}
                            onPress={() => toggleGoal(goal.id)}
                            pressStyle={{ opacity: 0.8 }}
                        >
                            <XStack gap="$3" ai="center">
                                <Text fontSize="$6">{goal.icon}</Text>
                                <Text
                                    fontSize="$5"
                                    fontWeight="bold"
                                    color={goals.includes(goal.id) ? 'white' : '$gray12'}
                                >
                                    {goal.label}
                                </Text>
                            </XStack>
                        </Button>
                    ))}
                </YStack>
            </YStack>
        </YStack>

    );
}