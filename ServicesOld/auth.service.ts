import { supabase } from "@/lib/supabase";
import { athleteProfileLocalRepo } from "@/repos/athleteProfile.local.repo";
import { coachProfileLocalRepo } from "@/repos/coachProfile.local.repo";
import { debugDumpLocalTables } from "@/repos/debug.local.repo";
import { outboxLocalRepo } from "@/repos/outbox.local.repo";
import { profileLocalRepo } from "@/repos/profile.local.repo";
import NetInfo from "@react-native-community/netinfo";
import { purgeLocalUserData } from "./account.local";
import { seedLocalStubsOnSignup } from "./auth.local";
import { profileService } from "./profile.service";
export interface SignUpData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: "athlete" | "coach";
}

export interface SignInData {
  email: string;
  password: string;
}

export type Gender = "Male" | "Female" | "Other" | "";
export type WeightUnit = "kg" | "lbs";
export type HeightUnit = "in" | "cm";
export type ExperienceLevel =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "expert"
  | "";
export type PrimarySport = "Powerlifting" | "Bodybuilding" | "Other" | "";

export interface OnBoardingData {
  DoB: Date | null;
  country: string;
  gender: Gender;
  weight: number;
  weightUnit: WeightUnit;
  height: number;
  heightUnit: HeightUnit;
  experience: ExperienceLevel;
  goals: string[];
  primarySport?: PrimarySport;
  federation?: string;
  weightClass?: string;
  instagramHandle?: string;
  biography?: string;
}

export type CoachingFormat = "online" | "in_person" | "hybrid";

export type CoachSpecialtyId =
  | "powerlifting"
  | "strength"
  | "hypertrophy"
  | "weightlifting"
  | "general_fitness";

export type CoachAthleteLevelId =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "expert";

type SpecialtyOption = { id: CoachSpecialtyId; label: string };
type LevelOption = { id: CoachAthleteLevelId; label: string };

export type CoachOnBoardingData = {
  yearsCoaching: number;
  coachingFormat: CoachingFormat;
  acceptingNewAthletes: boolean;
  specialties: CoachSpecialtyId[];
  athleteLevels: CoachAthleteLevelId[];
  monthlyRate?: number | null;
  location: string;
  biography: string;
  instagramHandle: string | null;
  website?: string | null;
  certifications?: string | null;
  gender: Gender;
};

class AuthService {
  async signUp({ email, password, firstName, lastName, role }: SignUpData) {
    try {
      console.log("Starting sign up for:", email);

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            role,
          },
        },
      });

      if (authError) {
        console.error("Auth error:", authError);
        throw authError;
      }

      if (!authData.user) {
        throw new Error("User creation failed");
      }

      const userId = authData.user.id;
      const resolvedEmail = authData.user.email ?? email;

      console.log("User created:", userId);

      await seedLocalStubsOnSignup({
        userId,
        email: resolvedEmail,
        signUpData: { email, password, firstName, lastName, role },
      });

      const net = await NetInfo.fetch();
      if (net.isConnected) {
        try {
          await profileService.getProfile(userId, { refresh: true });
        } catch (e) {
          console.log("Profile refresh after signup failed (ok):", e);
        }
      }
      await debugDumpLocalTables();
      return { user: authData.user, session: authData.session };
    } catch (error) {
      console.error("Sign up error:", error);
      throw error;
    }
  }

  async signIn({ email, password }: SignInData) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        console.error("Sign in error:", error);
        throw error;
      }
      return { user: data.user, session: data.session };
    } catch (error) {
      console.error("Sign in error:", error);
      throw error;
    }
  }

  async signOut() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error("Sign out error:", error);
      throw error;
    }
  }

  async getSession() {
    try {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();
      if (error) {
        console.error("Get session error:", error);
        throw error;
      }
      return session;
    } catch (error) {
      console.error("Get session error:", error);
      return null;
    }
  }

  async getCurrentUser() {
    try {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error) throw error;
      return user;
    } catch (error) {
      console.error("Get current user error:", error);
      throw error;
    }
  }

  async resetPassword(email: string) {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: "yourapp://reset-password",
      });
      if (error) throw error;
    } catch (error) {
      console.error("Reset password error:", error);
      throw error;
    }
  }

  async updatePassword(newPassword: string) {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
    } catch (error) {
      console.error("Update password error:", error);
      throw error;
    }
  }

  async completeAthleteOnboarding(userId: string, data: OnBoardingData) {
    console.log("Completing athlete onboarding for:", userId);

    const heightNumber = Number(data.height);
    const heightCm =
      data.heightUnit === "cm" ? heightNumber : heightNumber * 2.54;

    const distanceUnit: "metric" | "imperial" =
      data.heightUnit === "cm" ? "metric" : "imperial";

    // Server payload (matches Supabase columns)
    const payload = {
      id: userId,
      gender: data.gender.toString(),
      height_cm: Number.isNaN(heightCm) ? null : heightCm,
      weight_unit: data.weightUnit.toString(),
      distance_unit: distanceUnit.toString(),
      experience_level: data.experience.toString(),
      goals: data.goals,
      country: data.country,
      date_of_birth: data.DoB, // Supabase can accept Date; if you prefer: data.DoB?.toISOString().slice(0,10)
      federation: data.federation ?? null,
      weight_class: data.weightClass ?? null,
      primary_sport: data.primarySport?.toString() ?? null,
      instagram_handle: data.instagramHandle ?? null,
      biography: data.biography ?? null,
    };

    // 1) Local write first (mark dirty)
    await athleteProfileLocalRepo.upsert(
      {
        id: userId,
        gender: payload.gender ?? null,
        height_cm: payload.height_cm ?? null,
        weight_unit: payload.weight_unit ?? null,
        distance_unit: payload.distance_unit ?? null,
        experience_level: payload.experience_level ?? null,
        goals_json: JSON.stringify(payload.goals ?? []),
        country: payload.country ?? null,
        date_of_birth: payload.date_of_birth
          ? new Date(payload.date_of_birth).toISOString().slice(0, 10)
          : null,
        federation: payload.federation ?? null,
        weight_class: payload.weight_class ?? null,
        primary_sport: payload.primary_sport ?? null,
        instagram_handle: payload.instagram_handle ?? null,
        biography: payload.biography ?? null,
        updated_at: new Date().toISOString(),
      },
      { source: "local" }
    );

    // 2) Online? push now. Offline? enqueue outbox and return success.
    if (!(await this.isOnline())) {
      await outboxLocalRepo.enqueue(
        "athlete_profiles",
        userId,
        "upsert",
        payload
      );
      console.log("Offline: queued athlete onboarding in outbox");
      return;
    }
    const { error } = await supabase.from("athlete_profiles").upsert(payload);

    if (error) {
      await athleteProfileLocalRepo.setSyncError(userId, error.message);
      console.error("Athlete profile upsert error:", error);
      throw error;
    }
    await athleteProfileLocalRepo.markClean(userId);
    console.log("Athlete onboarding completed successfully");
  }

  async completeCoachOnboarding(userId: string, data: CoachOnBoardingData) {
    console.log("Completing coach onboarding for:", userId);

    const yearsCoachingNumber = Number.parseInt(String(data.yearsCoaching), 10);
    const monthlyRateNumber =
      data.monthlyRate === null || data.monthlyRate === undefined
        ? null
        : Number.parseFloat(String(data.monthlyRate));

    const payload = {
      id: userId,
      years_coaching: Number.isNaN(yearsCoachingNumber)
        ? null
        : yearsCoachingNumber,
      coaching_format: data.coachingFormat?.toString() ?? null,
      accepting_new: data.acceptingNewAthletes,
      specialties: data.specialties ?? [],
      athlete_levels: data.athleteLevels ?? [],
      monthly_rate:
        monthlyRateNumber === null || Number.isNaN(monthlyRateNumber)
          ? null
          : monthlyRateNumber,
      location: data.location ?? null,
      biography: data.biography ?? null,
      instagram_handle: data.instagramHandle ?? null,
      website: data.website ?? null,
      certifications: data.certifications ?? null,
      gender: data.gender.toString() ?? null,
    };

    // 1) Local write first (mark dirty)
    await coachProfileLocalRepo.upsert(
      {
        id: userId,
        years_coaching: payload.years_coaching ?? null,
        coaching_format: payload.coaching_format ?? null,
        accepting_new: payload.accepting_new ? 1 : 0,
        specialties_json: JSON.stringify(payload.specialties ?? []),
        athlete_levels_json: JSON.stringify(payload.athlete_levels ?? []),
        monthly_rate: payload.monthly_rate ?? null,
        location: payload.location ?? null,
        biography: payload.biography ?? null,
        instagram_handle: payload.instagram_handle ?? null,
        website: payload.website ?? null,
        certifications: payload.certifications ?? null,
        gender: payload.gender ?? null,
        updated_at: new Date().toISOString(),
      },
      { source: "local" }
    );

    // 2) Offline? queue it.
    if (!(await this.isOnline())) {
      await outboxLocalRepo.enqueue(
        "coach_profiles",
        userId,
        "upsert",
        payload
      );
      console.log("Offline: queued coach onboarding in outbox");
      return;
    }

    const { error } = await supabase.from("coach_profiles").upsert(payload);

    if (error) {
      await coachProfileLocalRepo.setSyncError(userId, error.message);
      console.error("Coach profile upsert error:", error);
      throw error;
    }

    await coachProfileLocalRepo.markClean(userId);
    console.log("Coach onboarding completed successfully");
  }

  async hasCompletedOnboarding(userId: string): Promise<boolean> {
    // 1) Local role
    const localProfile = await profileLocalRepo.getById(userId);

    // If we have no local profile and we're online, you can optionally refresh here,
    // but usually signup seeding guarantees local exists.
    const role = (localProfile?.role as any) ?? null;
    if (!role) return false;

    // 2) Local check
    const localCheck = async () => {
      if (role === "athlete") {
        const athlete = await athleteProfileLocalRepo.getById(userId);
        if (!athlete) return false;

        const goals = this.safeParseArray(athlete.goals_json);
        const genderOk = !!athlete.gender;
        const experienceOk = !!athlete.experience_level;
        const goalsOk = goals.length > 0;
        const h = Number(athlete.height_cm);
        const heightOk = Number.isFinite(h);

        console.log({
          genderOk,
          experienceOk,
          goalsOk,
          heightOk,
          height_cm: athlete.height_cm,
          goals_json: athlete.goals_json,
        });

        return genderOk && experienceOk && goalsOk && heightOk;
      } else {
        const coach = await coachProfileLocalRepo.getById(userId);
        if (!coach) return false;

        const specialties = this.safeParseArray(coach.specialties_json);
        const levels = this.safeParseArray(coach.athlete_levels_json);

        const y = Number(coach.years_coaching);
        const yearsOk = Number.isFinite(y) && y >= 0;

        const specialtiesOk = specialties.length > 0;
        const levelsOk = levels.length > 0;

        return yearsOk && specialtiesOk && levelsOk;
      }
    };

    const localDone = await localCheck();

    // 3) If offline, local answer is final
    if (!(await this.isOnline())) return localDone;

    // 4) If online, refresh from server to keep cache accurate (optional but nice)
    try {
      if (role === "athlete") {
        const { data, error } = await supabase
          .from("athlete_profiles")
          .select("*")
          .eq("id", userId)
          .maybeSingle();

        if (!error && data) {
          await athleteProfileLocalRepo.upsert(
            {
              id: userId,
              date_of_birth: data.date_of_birth ?? null,
              gender: data.gender ?? null,
              height_cm: data.height_cm ?? null,
              weight_unit: data.weight_unit ?? null,
              distance_unit: data.distance_unit ?? null,
              experience_level: data.experience_level ?? null,
              goals_json: JSON.stringify(data.goals ?? []),
              federation: data.federation ?? null,
              country: data.country ?? null,
              biography: data.biography ?? null,
              weight_class: data.weight_class ?? null,
              primary_sport: data.primary_sport ?? null,
              instagram_handle: data.instagram_handle ?? null,
              updated_at: new Date().toISOString(),
            },
            { source: "remote" }
          );
        }
      } else {
        const { data, error } = await supabase
          .from("coach_profiles")
          .select("*")
          .eq("id", userId)
          .maybeSingle();

        if (!error && data) {
          await coachProfileLocalRepo.upsert(
            {
              id: userId,
              years_coaching: data.years_coaching ?? null,
              coaching_format: data.coaching_format ?? null,
              accepting_new:
                data.accepting_new == null ? null : data.accepting_new ? 1 : 0,
              specialties_json: JSON.stringify(data.specialties ?? []),
              athlete_levels_json: JSON.stringify(data.athlete_levels ?? []),
              monthly_rate: data.monthly_rate ?? null,
              location: data.location ?? null,
              biography: data.biography ?? null,
              instagram_handle: data.instagram_handle ?? null,
              website: data.website ?? null,
              certifications: data.certifications ?? null,
              gender: data.gender ?? null,
              updated_at: new Date().toISOString(),
            },
            { source: "remote" }
          );
        }
      }
    } catch (e) {
      // ignore refresh failures; localDone is still valid for UX
      console.log("Onboarding refresh failed (ok):", e);
    }

    // recompute after refresh
    return await localCheck();
  }

  async cancelOnboarding() {
    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr) throw userErr;

    const user = userRes.user;
    if (!user) return;

    const userId = user.id;
    const net = await NetInfo.fetch();
    if (!net.isConnected) {
      // Option A (recommended): block deletion when offline
      throw new Error("You must be online to delete your account.");
    }

    try {
      // 1) Remote delete (Edge Function)
      const { error: fnErr } = await supabase.functions.invoke("delete-self");
      if (fnErr) throw fnErr;
    } finally {
      // 2) Always purge local (prevents ghost local stubs)
      await purgeLocalUserData(userId).catch((e) =>
        console.log("Local purge failed (non-fatal):", e)
      );
    }
    await supabase.auth.signOut();
    await debugDumpLocalTables();
  }

  async isOnline() {
    const s = await NetInfo.fetch();
    return s.isConnected === true;
  }

  safeParseArray(json: string | null): any[] {
    try {
      const v = JSON.parse(json ?? "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }
}

export const authService = new AuthService();
