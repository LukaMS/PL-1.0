import SignInComponent from "@/components/auth/SignInComponent";
import { useAuth } from "@/providers/AuthContext";
import { router } from "expo-router";
import { useState } from "react";

export default function SignInPage() {
    const {
        signIn,
        loading,
        profile,
        onboardingComplete,
        hasCompletedOnboarding,
    } = useAuth();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");

    const handleSignIn = async () => {
        try {
            setError("");
            if (!email || !password) {
                setError("Please fill in all fields");
                return;
            }

            const { profile, onboardingComplete } = await signIn({ email, password });

            if (!onboardingComplete) {
                router.replace(profile.role === "coach" ? "/(auth)/coachOnBoarding" : "/(auth)/athleteOnBoarding");
                return;
            }

            router.replace(profile.role === "coach" ? "/(coach)/(tabs)" : "/(athlete)/(tabs)");
        } catch (err: any) {
            console.error("Sign in error:", err);
            setError(err.message || "Failed to sign in");
        }
    };

    const navCreateAccount = () => {
        router.push('/(auth)/create-account');
    }
    const navForgotPassword = () => {
        router.push('/(auth)/forgotPassword');
    };
    const formValid = !!email && !!password;

    return (
        <SignInComponent
            email={email}
            password={password}
            error={error}
            isFormValid={formValid}
            loading={loading}
            setEmail={setEmail}
            setPassword={setPassword}
            handleCreateAccount={navCreateAccount}
            handleForgotPassword={navForgotPassword}
            handleSignIn={handleSignIn}
        />
    );
}