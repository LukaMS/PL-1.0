import { Keyboard } from "react-native";
import { Button, Card, Progress, Text, XStack, YStack } from "tamagui";
import ExperienceOB from "./ExperienceOB";
import GoalOB from "./GoalOB";
import PersonalInfoOB from "./PersonalInfoOB";
import ProfileOB from "./ProfileOB";

type Gender = "Male" | "Female" | "Other" | "";
type WeightUnit = "kg" | "lbs";
type HeightUnit = "in" | "cm";
type ExperienceId = "beginner" | "intermediate" | "advanced" | "expert";
type ExperienceState = ExperienceId | "";
type GoalId = "strength" | "compete" | "track" | "technique";
type sport = "Powerlifting" | "Bodybuilding" | "Other" | "";
type ExperienceLevel = { id: ExperienceId; label: string; desc: string };
type GoalOption = { id: string; label: string; icon: string };

type OnBoardingProps = {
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
    country: string;
    setCountry: (v: string) => void;
    DoB: Date | null;
    setDoB: (v: Date) => void;
    gender: Gender;
    setGender: (v: Gender) => void;
    weight: string;
    setWeight: (v: string) => void;
    weightUnit: WeightUnit;
    setWeightUnit: (v: WeightUnit) => void;
    height: string;
    setHeight: (v: string) => void;
    heightUnit: HeightUnit;
    setHeightUnit: (v: HeightUnit) => void;
    experience: ExperienceState;
    setExperience: (v: ExperienceState) => void;
    goals: string[];
    setGoals: (v: string[]) => void;
    error: string;
    currentStep: number;
    totalSteps: number;
    loading: boolean;
    experienceLevels: readonly ExperienceLevel[];
    goalOptions: readonly GoalOption[];
    handleBack: () => void;
    handleNext: () => void;
    toggleGoal: (v: string) => void;
    isStepValid: () => string | boolean;
    handleCancel: () => void;
};


export default function OnBoardingComponent({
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
    country,
    setCountry,
    DoB,
    setDoB,
    gender,
    setGender,
    weight,
    setWeight,
    weightUnit,
    setWeightUnit,
    height,
    setHeight,
    heightUnit,
    setHeightUnit,
    experience,
    setExperience,
    goals,
    setGoals,
    error,
    currentStep,
    totalSteps,
    loading,
    experienceLevels,
    goalOptions,
    handleBack,
    handleNext,
    toggleGoal,
    isStepValid,
    handleCancel
}: OnBoardingProps) {
    return (
        <YStack
            f={1}
            backgroundColor="#f5f5f5"
            pt="$8"
            px="$4"
            pb="$4"
            onPress={() => Keyboard.dismiss()}
        >
            <XStack jc="flex-end" mb="$2">
                <Button
                    size="$3"
                    backgroundColor="transparent"
                    color="$gray11"
                    onPress={handleCancel}
                    disabled={loading}
                    pressStyle={{ opacity: 0.6 }}
                >
                    Cancel
                </Button>
            </XStack>
            {/* Progress Bar */}
            <YStack mb="$6" mt="$2">
                <XStack jc="space-between" mb="$2">
                    <Text color="$gray11" fontSize="$2">
                        Step {currentStep} of {totalSteps}
                    </Text>
                    <Text color="#7c3aed" fontSize="$2" fontWeight="bold">
                        {Math.round((currentStep / totalSteps) * 100)}%
                    </Text>
                </XStack>
                <Progress value={(currentStep / totalSteps) * 100} max={100}>
                    <Progress.Indicator animation="bouncy" backgroundColor="#7c3aed" />
                </Progress>
            </YStack>

            {/* Error Message */}
            {error && (
                <YStack
                    backgroundColor="#fee2e2"
                    p="$3"
                    borderRadius="$3"
                    borderWidth={1}
                    borderColor="#ef4444"
                    mb="$4"
                >
                    <Text fontSize="$3" color="#dc2626">
                        {error}
                    </Text>
                </YStack>
            )}

            {/* Content Area */}
            <YStack f={1} jc="flex-start" mt="$4">
                <Card elevate size="$4" w="100%" p="$6" gap="$6">
                    {currentStep === 1 && (
                        <PersonalInfoOB
                            gender={gender}
                            height={height}
                            weight={weight}
                            DoB={DoB}
                            country={country}
                            weightUnit={weightUnit}
                            heightUnit={heightUnit}
                            setWeightUnit={setWeightUnit}
                            setHeightUnit={setHeightUnit}
                            setGender={setGender}
                            setHeight={setHeight}
                            setWeight={setWeight}
                            setDoB={setDoB}
                            setCountry={setCountry}
                        />
                    )}
                    {currentStep === 2 && (
                        <ExperienceOB
                            experience={experience}
                            setExperience={setExperience}
                            experienceLevels={experienceLevels}
                        />
                    )}
                    {currentStep === 3 && (
                        <GoalOB
                            goals={goals}
                            setGoals={setGoals}
                            toggleGoal={toggleGoal}
                            goalOptions={goalOptions}
                        />
                    )}
                    {currentStep === 4 && (
                        <ProfileOB
                            federation={federation}
                            weightClass={weightClass}
                            biography={biography}
                            instagramHandle={instagramHandle}
                            primarySport={primarySport}
                            setFederation={setFederation}
                            setWeightClass={setWeightClass}
                            setBiography={setBiography}
                            setInstagramHandle={setInstagramHandle}
                            setPrimarySport={setPrimarySport}
                        />

                    )}
                    {/* Navigation Buttons */}
                    <XStack gap="$3" mt="$2">
                        {currentStep > 1 && (
                            <Button
                                f={1}
                                size="$5"
                                backgroundColor="white"
                                color="$gray11"
                                borderColor="#e9d5ff"
                                borderWidth={1}
                                onPress={handleBack}
                                pressStyle={{ opacity: 0.8 }}
                                disabled={loading}
                            >
                                Back
                            </Button>
                        )}
                        <Button
                            f={currentStep === 1 ? 1 : 2}
                            size="$5"
                            backgroundColor="#7c3aed"
                            color="white"
                            onPress={handleNext}
                            disabled={!isStepValid() || loading}
                            opacity={!isStepValid() || loading ? 0.5 : 1}
                            pressStyle={{ backgroundColor: '#6d28d9' }}
                        >
                            {loading ? 'Saving...' : currentStep === totalSteps ? 'Complete' : 'Next'}
                        </Button>
                    </XStack>
                </Card>
            </YStack>
        </YStack>
    )
}