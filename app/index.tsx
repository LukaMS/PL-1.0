import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthContext";
import {
  debugDumpLocalTables,
  purgeAllLocalData,
} from "@/repos/debug.local.repo";
import { Redirect } from "expo-router";
import { useEffect } from "react";

export default function Index() {
  const {
    user,
    profile,
    loading,
    onboardingComplete,
    setProfile,
    setOnboardingComplete,
    hasCompletedOnboarding,
  } = useAuth();

  useEffect(() => {
    const hardReset = async () => {
      try {
        console.log("Hard reset: signing out any existing Supabase session...");
        debugDumpLocalTables();
        // //devWipeWorkouts();
        await purgeAllLocalData();
        await supabase.auth.signOut();
        setOnboardingComplete(null);
        setProfile(null);
        debugDumpLocalTables();
      } catch (e) {
        console.log("Error during hard reset signOut:", e);
      }
    };
    hardReset();
  }, []);

  useEffect(() => {
    if (user && onboardingComplete === null) {
      hasCompletedOnboarding(user.id);
    }
  }, [user, onboardingComplete, hasCompletedOnboarding]);

  if (!user) {
    console.log("Index: No user, redirecting to sign in");
    return <Redirect href="/(auth)/sign-in" />;
  }
  if (onboardingComplete === false) {
    if (profile?.role === "coach") {
      return <Redirect href="/(auth)/coachOnBoarding" />;
    } else {
      return <Redirect href="/(auth)/athleteOnBoarding" />;
    }
  }
  if (profile?.role === "coach") {
    return <Redirect href="/(coach)/(tabs)" />;
  } else {
    console.log("Index: User and profile exist, redirecting to athlete home");
    return <Redirect href="/(athlete)/(tabs)" />;
  }
}
