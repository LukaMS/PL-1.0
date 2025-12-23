import { Keyboard, ScrollView } from "react-native";
import { Button, Card, Progress, Text, XStack, YStack } from "tamagui";
import CoachInfoOB from "./CoachingInfoOB";
import PersonalOB from "./PersonalOB";


type Gender = "Male" | "Female" | "Other" | "";
export type CoachingFormat = 'online' | 'in_person' | 'hybrid';

export type CoachSpecialtyId =
    | 'powerlifting'
    | 'strength'
    | 'hypertrophy'
    | 'weightlifting'
    | 'general_fitness';

export type CoachAthleteLevelId =
    | 'beginner'
    | 'intermediate'
    | 'advanced'
    | 'expert';

type SpecialtyOption = { id: CoachSpecialtyId; label: string };
type LevelOption = { id: CoachAthleteLevelId; label: string };

type OnBoardingProps = {
    biography: string;
    instagramHandle: string;
    setBiography: (v: string) => void;
    setInstagramHandle: (v: string) => void;
    location: string;
    setLocation: (v: string) => void;
    gender: Gender;
    setGender: (v: Gender) => void;
    error: string;
    currentStep: number;
    website: string;
    setWebsite: (v: string) => void;
    totalSteps: number;
    loading: boolean;
    handleBack: () => void;
    handleNext: () => void;
    isStepValid: () => string | boolean;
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
    certifications: string;
    setCertifications: (v: string) => void;
    handleCancel: () => void;
};


export default function CoachOnBoardingComponent({

    biography,
    instagramHandle,
    setBiography,
    setInstagramHandle,
    location,
    setLocation,
    gender,
    setGender,
    error,
    currentStep,
    totalSteps,
    loading,
    coachingFormat,
    setCoachingFormat,
    acceptingNewAthletes,
    setAcceptingNewAthletes,
    specialties,
    toggleSpecialty,
    athleteLevels,
    toggleAthleteLevel,
    handleBack,
    handleNext,
    monthlyRate,
    setMonthlyRate,
    isStepValid,
    specialtyOptions,
    levelOptions,
    certifications,
    setCertifications,
    yearsCoaching,
    setYearsCoaching,
    website,
    setWebsite,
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
            <Card elevate size="$4" w="100%" p="$6" gap="$4" f={1}>
                {/* Scrollable content */}
                <YStack f={1}>
                    <ScrollView
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={{ flexGrow: 1, paddingBottom: 12 }}
                        showsVerticalScrollIndicator={false}
                    >
                        {currentStep === 1 && (
                            <CoachInfoOB
                                yearsCoaching={yearsCoaching}
                                setYearsCoaching={setYearsCoaching}
                                coachingFormat={coachingFormat}
                                setCoachingFormat={setCoachingFormat}
                                acceptingNewAthletes={acceptingNewAthletes}
                                setAcceptingNewAthletes={setAcceptingNewAthletes}
                                specialties={specialties}
                                toggleSpecialty={toggleSpecialty}
                                athleteLevels={athleteLevels}
                                toggleAthleteLevel={toggleAthleteLevel}
                                monthlyRate={monthlyRate}
                                setMonthlyRate={setMonthlyRate}
                                specialtyOptions={specialtyOptions}
                                levelOptions={levelOptions}
                            />
                        )}

                        {currentStep === 2 && (
                            <PersonalOB
                                biography={biography}
                                setBiography={setBiography}
                                location={location}
                                setLocation={setLocation}
                                instagramHandle={instagramHandle}
                                setInstagramHandle={setInstagramHandle}
                                website={website}
                                setWebsite={setWebsite}
                                certifications={certifications}
                                setCertifications={setCertifications}
                                gender={gender}
                                setGender={setGender}
                            />

                        )}
                    </ScrollView>
                </YStack>

                {/* Pinned Navigation Buttons */}
                <XStack gap="$3">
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
                        pressStyle={{ backgroundColor: "#6d28d9" }}
                    >
                        {loading ? "Saving..." : currentStep === totalSteps ? "Complete" : "Next"}
                    </Button>
                </XStack>
            </Card>
        </YStack>
    )
}