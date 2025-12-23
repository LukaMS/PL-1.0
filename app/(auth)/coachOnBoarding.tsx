import CoachOnBoardingComponent, { CoachAthleteLevelId, CoachingFormat, CoachSpecialtyId } from "@/components/auth/CoachOnBoarding/CoachOnBoardingComponent";
import { useAuth } from "@/providers/AuthContext";
import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

export default function CoachOnBoardingPage() {
    const totalSteps = 2;
    const { completeCoachOnboarding, cancelOnboarding, loading } = useAuth();
    const [currentStep, setCurrentStep] = useState(1);
    const [yearsCoaching, setYearsCoaching] = useState("");
    const [location, setLocation] = useState("");
    const [gender, setGender] = useState<"Male" | "Female" | "Other" | "">("");
    const [specialties, setSpecialties] = useState<CoachSpecialtyId[]>([]);
    const [athleteLevels, setAthleteLevels] = useState<CoachAthleteLevelId[]>([]);
    const [acceptingNewAthletes, setAcceptingNewAthletes] = useState(true);
    const [coachingFormat, setCoachingFormat] =
        useState<CoachingFormat>("online");
    const [error, setError] = useState("");
    const [instagramHandle, setInstagramHandle] = useState("");
    const [biography, setBiography] = useState("");
    const [monthlyRate, setMonthlyRate] = useState("");
    const [website, setWebsite] = useState("");
    const [certifications, setCertifications] = useState("");

    const specialtyOptions: { id: CoachSpecialtyId; label: string }[] = [
        { id: "powerlifting", label: "Powerlifting" },
        { id: "strength", label: "Strength" },
        { id: "hypertrophy", label: "Hypertrophy" },
        { id: "weightlifting", label: "Weightlifting" },
        { id: "general_fitness", label: "General Fitness" },
    ];

    const levelOptions: { id: CoachAthleteLevelId; label: string }[] = [
        { id: "beginner", label: "Beginner" },
        { id: "intermediate", label: "Intermediate" },
        { id: "advanced", label: "Advanced" },
        { id: "expert", label: "Expert" },
    ];

    const toggleSpecialty = (id: CoachSpecialtyId) => {
        setSpecialties((prev) =>
            prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
        );
    };

    const toggleAthleteLevel = (id: CoachAthleteLevelId) => {
        setAthleteLevels((prev) =>
            prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id]
        );
    };

    const handleNext = () => {
        if (currentStep < totalSteps) {
            setCurrentStep(currentStep + 1);
        } else {
            handleComplete();
        }
    };

    const handleBack = () => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1);
        }
    };

    const handleComplete = async () => {
        try {
            setError("");

            const bio = biography.trim();
            const loc = location.trim();
            const ig = instagramHandle.trim();
            const web = website.trim();
            const certs = certifications.trim();

            // Required validation
            if (!yearsCoaching.trim()) {
                setError("Please enter your years coaching.");
                return;
            }
            if (specialties.length === 0) {
                setError("Please select at least one specialty.");
                return;
            }
            if (athleteLevels.length === 0) {
                setError("Please select at least one athlete level.");
                return;
            }
            if (!bio) {
                setError("Please enter your biography.");
                return;
            }
            if (!loc) {
                setError("Please enter your location.");
                return;
            }

            const yearsCoachingNumber = Number.parseInt(yearsCoaching.trim(), 10);
            if (Number.isNaN(yearsCoachingNumber) || yearsCoachingNumber < 0) {
                setError("Please enter a valid number of years coaching.");
                return;
            }

            const monthlyRateTrimmed = monthlyRate.trim();
            const monthlyRateNumber =
                monthlyRateTrimmed === "" ? null : Number.parseFloat(monthlyRateTrimmed);

            if (
                monthlyRateNumber !== null &&
                (Number.isNaN(monthlyRateNumber) || monthlyRateNumber < 0)
            ) {
                setError("Please enter a valid monthly rate (or leave it blank).");
                return;
            }

            await completeCoachOnboarding({
                yearsCoaching: yearsCoachingNumber,
                coachingFormat,
                acceptingNewAthletes,
                specialties,
                athleteLevels,
                biography: bio,
                location: loc,
                monthlyRate: monthlyRateNumber,
                instagramHandle: ig ? ig : null,
                website: web ? web : null,
                certifications: certs ? certs : null,
                gender: gender ? gender : "",
            });
            console.log('COACH DONE!')
            // router.replace("/(coach)/(tabs)");
        } catch (err: any) {
            console.error("Coach onboarding error:", err);
            setError(err?.message || "Failed to complete coach onboarding");
        }
    };


    const isStepValid = () => {
        return true;
    };

    const handleCancel = () => {
        Alert.alert(
            "Cancel onboarding?",
            "This will delete your account and return you to sign up.",
            [
                { text: "Keep going", style: "cancel" },
                {
                    text: "Delete account",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await cancelOnboarding();
                            router.replace("/(auth)/create-account");
                        } catch (e: any) {
                            console.error("Cancel onboarding error:", e);
                            setError(e?.message ?? "Failed to cancel onboarding");
                        }
                    },
                },
            ]
        );
    };

    return (
        <CoachOnBoardingComponent
            biography={biography}
            instagramHandle={instagramHandle}
            setBiography={setBiography}
            setInstagramHandle={setInstagramHandle}
            location={location}
            setLocation={setLocation}
            gender={gender}
            setGender={setGender}
            error={error}
            currentStep={currentStep}
            totalSteps={totalSteps}
            loading={loading}
            coachingFormat={coachingFormat}
            setCoachingFormat={setCoachingFormat}
            acceptingNewAthletes={acceptingNewAthletes}
            setAcceptingNewAthletes={setAcceptingNewAthletes}
            specialties={specialties}
            toggleSpecialty={toggleSpecialty}
            athleteLevels={athleteLevels}
            toggleAthleteLevel={toggleAthleteLevel}
            handleBack={handleBack}
            handleNext={handleNext}
            monthlyRate={monthlyRate}
            setMonthlyRate={setMonthlyRate}
            isStepValid={isStepValid}
            specialtyOptions={specialtyOptions}
            levelOptions={levelOptions}
            website={website}
            setWebsite={setWebsite}
            yearsCoaching={yearsCoaching}
            setYearsCoaching={setYearsCoaching}
            certifications={certifications}
            setCertifications={setCertifications}
            handleCancel={handleCancel}
        />
    );
}
