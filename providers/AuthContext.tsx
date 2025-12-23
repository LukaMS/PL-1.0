import { supabase } from "@/lib/supabase";
import { purgeAllLocalData } from "@/repos/debug.local.repo";
import {
  authService,
  CoachOnBoardingData,
  OnBoardingData,
  SignInData,
  SignUpData,
} from "@/services/auth.service";
import { userService } from "@/services/user.service";
import { Profile } from "@/types/database.types";
import { Session, User } from "@supabase/supabase-js";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (data: SignUpData) => Promise<void>;
  signIn: (
    data: SignInData
  ) => Promise<{ profile: Profile; onboardingComplete: boolean }>;
  signOut: () => Promise<void>;
  completeOnboarding: (data: OnBoardingData) => Promise<void>;
  completeCoachOnboarding: (data: CoachOnBoardingData) => Promise<void>;
  hasCompletedOnboarding: (userId?: string) => Promise<boolean>;
  onboardingComplete: boolean | null;
  refreshProfile: () => Promise<void>;
  cancelOnboarding: () => Promise<void>;
  setOnboardingComplete: (b: boolean | null) => void;
  setProfile: (v: Profile | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboardingComplete, setOnboardingComplete] = useState<boolean | null>(
    null
  );

  const initCompleteRef = React.useRef(false);
  const loadProfilePromiseRef = React.useRef<Promise<void> | null>(null);

  useEffect(() => {
    const initialzeAuth = async () => {
      try {
        const session = await authService.getSession();
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          await loadProfile(session.user.id);
          await hasCompletedOnboarding(session.user.id);
        } else {
          setOnboardingComplete(null);
        }
      } catch (error) {
        console.log("Error Pussy: ", error);
      } finally {
        setLoading(false);
        initCompleteRef.current = true;
      }
    };

    initialzeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!initCompleteRef.current) {
        return;
      }

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user && event === "SIGNED_IN") {
        await loadProfile(session.user.id);
        await hasCompletedOnboarding(session.user.id);
      } else if (!session?.user) {
        setProfile(null);
        setOnboardingComplete(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const loadProfile = async (userId: string) => {
    if (loadProfilePromiseRef.current) {
      await loadProfilePromiseRef.current;
      return;
    }

    const loadPromise = (async () => {
      try {
        const userProfile = await userService.getProfile(userId);
        setProfile(userProfile ?? null);
      } catch (err: any) {
        console.log("Error PUSSY: ", err);

        setProfile(null);
      } finally {
        loadProfilePromiseRef.current = null;
      }
    })();

    loadProfilePromiseRef.current = loadPromise;
    await loadPromise;
  };

  const signUp = async (data: SignUpData) => {
    try {
      setLoading(true);
      const { user: newUser, session: newSession } = await authService.signUp(
        data
      );

      if (newUser && newSession) {
        setSession(newSession);
        setUser(newUser);
        await loadProfile(newUser.id);
        console.log("Sign up complete, session set");
      }
    } catch (error) {
      console.error("Sign up error:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (data: SignInData) => {
    setLoading(true);
    try {
      setProfile(null);
      setOnboardingComplete(null);

      const { user: signedInUser, session: signedInSession } =
        await authService.signIn(data);
      setUser(signedInUser ?? null);
      setSession(signedInSession ?? null);

      if (!signedInUser) throw new Error("No user returned from sign in");

      // loadProfile sets state, but we also want the value right now:
      const p = await userService.getProfile(signedInUser.id, {
        refresh: true,
      });
      if (!p) throw new Error("Profile not found");

      setProfile(p);

      const done = await authService.hasCompletedOnboarding(signedInUser.id);
      setOnboardingComplete(done);

      return { profile: p, onboardingComplete: done };
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    try {
      setLoading(true);
      await purgeAllLocalData();
      await authService.signOut();
      setUser(null);
      setSession(null);
      setProfile(null);
      console.log("Sign out complete");
    } catch (error) {
      console.error("Sign out error:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const completeOnboarding = async (data: OnBoardingData) => {
    try {
      setLoading(true);
      let currentUser = user;
      if (!currentUser) {
        const {
          data: { user: fetchedUser },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !fetchedUser) {
          console.error("Error getting user:", userError);
          throw new Error("No user found. Please sign in again.");
        }

        currentUser = fetchedUser;
        setUser(currentUser);
      }
      await authService.completeAthleteOnboarding(currentUser.id, data);
      await loadProfile(currentUser.id);
      await hasCompletedOnboarding(currentUser.id);
    } catch (error) {
      console.error("Complete athlete onboarding error:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const completeCoachOnboarding = async (data: CoachOnBoardingData) => {
    try {
      setLoading(true);
      let currentUser = user;

      if (!currentUser) {
        const {
          data: { user: fetchedUser },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !fetchedUser) {
          console.error("Error getting user:", userError);
          throw new Error("No user found. Please sign in again.");
        }
        currentUser = fetchedUser;
        setUser(currentUser);
      }

      await authService.completeCoachOnboarding(currentUser.id, data);

      await loadProfile(currentUser.id);
      await hasCompletedOnboarding(currentUser.id);
    } catch (error) {
      console.error("Complete coach onboarding error:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const hasCompletedOnboarding = async (userId?: string) => {
    const id = userId ?? user?.id;
    if (!id) return false;
    const done = await authService.hasCompletedOnboarding(id);
    setOnboardingComplete(done);
    console.log(done);
    return done;
  };

  const refreshProfile = async () => {
    if (user) {
      console.log("Refreshing profile...");
      await loadProfile(user.id);
    } else {
      console.log("Cannot refresh profile - no user");
    }
  };

  const cancelOnboarding = async () => {
    setLoading(true);
    try {
      await authService.cancelOnboarding();
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        profile,
        signUp,
        signIn,
        signOut,
        completeOnboarding,
        completeCoachOnboarding,
        hasCompletedOnboarding,
        onboardingComplete,
        refreshProfile,
        cancelOnboarding,
        setOnboardingComplete,
        setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
