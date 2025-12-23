import OnBoardingComponent from "@/components/auth/AthleteOnBoarding/OnBoardingComponent";
import { useAuth } from "@/providers/AuthContext";
import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

export default function OnBoardingPage() {
  const { completeOnboarding, cancelOnboarding, loading } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 4;
  const [DoB, setDoB] = useState<Date | null>(null);
  const [country, setCountry] = useState("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other" | "">("");
  const [weight, setWeight] = useState("");
  const [weightUnit, setWeightUnit] = useState<"kg" | "lbs">("lbs");
  const [height, setHeight] = useState("");
  const [heightUnit, setHeightUnit] = useState<"in" | "cm">("in");
  const [experience, setExperience] = useState<
    "beginner" | "intermediate" | "advanced" | "expert" | ""
  >("");
  const [goals, setGoals] = useState<string[]>([]);
  const [primarySport, setPrimarySport] = useState<"Powerlifting" | "Bodybuilding" | "Other" | "">("");
  const [error, setError] = useState("");
  const [federation, setFederation] = useState("");
  const [weightClass, setWeightClass] = useState("");
  const [instagramHandle, setInstagramHandle] = useState("");
  const [biography, setBiography] = useState("");

  const experienceLevels = [
    { id: "beginner" as const, label: "Beginner", desc: "Less than 1 year" },
    { id: "intermediate" as const, label: "Intermediate", desc: "1-3 years" },
    { id: "advanced" as const, label: "Advanced", desc: "3-5 years" },
    { id: "expert" as const, label: "Expert", desc: "5+ years" },
  ];

  const goalOptions = [
    { id: "strength", label: "Build Strength", icon: "💪" },
    { id: "compete", label: "Compete", icon: "🏆" },
    { id: "track", label: "Track Progress", icon: "📊" },
    { id: "technique", label: "Improve Technique", icon: "🎯" },
  ];

  const toggleGoal = (goalId: string) => {
    if (goals.includes(goalId)) {
      setGoals(goals.filter((g) => g !== goalId));
    } else {
      setGoals([...goals, goalId]);
    }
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

      if (!gender || !experience) {
        setError("Please complete all required fields");
        return;
      }
      const weightNumber = Number.parseFloat(weight);
      const heightNumber = Number.parseFloat(height);

      if (
        Number.isNaN(weightNumber) ||
        weightNumber <= 0 ||
        Number.isNaN(heightNumber) ||
        heightNumber <= 0
      ) {
        setError("Please enter valid numbers for age, weight, and height.");
        return;
      }

      await completeOnboarding({
        DoB: DoB,
        gender,
        weight: weightNumber,
        weightUnit,
        height: heightNumber,
        heightUnit,
        experience,
        goals,
        country,
        federation,
        weightClass,
        primarySport,
        instagramHandle,
        biography
      });

      //router.replace("/(athlete)/(tabs)");
      console.log('WORKS!')
    } catch (err: any) {
      console.error("Onboarding error:", err);
      setError(err.message || "Failed to complete onboarding");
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
    <OnBoardingComponent
      federation={federation}
      setFederation={setFederation}
      weightClass={weightClass}
      setWeightClass={setWeightClass}
      instagramHandle={instagramHandle}
      setInstagramHandle={setInstagramHandle}
      biography={biography}
      setBiography={setBiography}
      DoB={DoB}
      setDoB={setDoB}
      country={country}
      setCountry={setCountry}
      gender={gender}
      setGender={setGender}
      weight={weight}
      setWeight={setWeight}
      weightUnit={weightUnit}
      setWeightUnit={setWeightUnit}
      height={height}
      setHeight={setHeight}
      heightUnit={heightUnit}
      setHeightUnit={setHeightUnit}
      experience={experience}
      setExperience={setExperience}
      goals={goals}
      setGoals={setGoals}
      error={error}
      currentStep={currentStep}
      totalSteps={totalSteps}
      loading={loading}
      experienceLevels={experienceLevels}
      goalOptions={goalOptions}
      handleBack={handleBack}
      handleNext={handleNext}
      toggleGoal={toggleGoal}
      isStepValid={isStepValid}
      primarySport={primarySport}
      setPrimarySport={setPrimarySport}
      handleCancel={handleCancel}
    />
  );
}
