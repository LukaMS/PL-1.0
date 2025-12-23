// services/auth.service.ts
// Consolidates:
// - auth.service.ts (existing)
// - auth.local.ts
// - account.local.ts

import { getDb } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import { athleteProfileLocalRepo } from "@/repos/athleteProfile.local.repo";
import { coachProfileLocalRepo } from "@/repos/coachProfile.local.repo";
import { debugDumpLocalTables } from "@/repos/debug.local.repo";
import { outboxLocalRepo } from "@/repos/outbox.local.repo";
import { LocalUserRole, profileLocalRepo } from "@/repos/profile.local.repo";
import { userService } from "@/services/user.service";
import NetInfo from "@react-native-community/netinfo";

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

async function isOnline() {
  const s = await NetInfo.fetch();
  return s.isConnected === true;
}

class AuthService {
  // -------------------- auth --------------------
  async signUp({ email, password, firstName, lastName, role }: SignUpData) {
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

    if (authError) throw authError;
    if (!authData.user) throw new Error("User creation failed");

    const userId = authData.user.id;
    const resolvedEmail = authData.user.email ?? email;

    // local stubs so onboarding works offline immediately
    await this.seedLocalStubsOnSignup({
      userId,
      email: resolvedEmail,
      signUpData: { email, password, firstName, lastName, role },
    });

    // If online, warm caches
    if (await isOnline()) {
      try {
        await userService.getProfile(userId, { refresh: true });
      } catch (e) {
        console.log("Profile refresh after signup failed (ok):", e);
      }
    }

    await debugDumpLocalTables();
    return { user: authData.user, session: authData.session };
  }

  async signIn({ email, password }: SignInData) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    return { user: data.user, session: data.session };
  }

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }

  async getSession() {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();
    if (error) return null;
    return session;
  }

  async getCurrentUser() {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error) throw error;
    return user;
  }

  async resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: "yourapp://reset-password",
    });
    if (error) throw error;
  }

  async updatePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  // -------------------- onboarding: athlete --------------------
  async completeAthleteOnboarding(userId: string, data: OnBoardingData) {
    const heightNumber = Number(data.height);
    const heightCm =
      data.heightUnit === "cm" ? heightNumber : heightNumber * 2.54;

    const distanceUnit: "metric" | "imperial" =
      data.heightUnit === "cm" ? "metric" : "imperial";

    const payload = {
      id: userId,
      gender: data.gender.toString(),
      height_cm: Number.isNaN(heightCm) ? null : heightCm,
      weight_unit: data.weightUnit.toString(),
      distance_unit: distanceUnit.toString(),
      experience_level: data.experience.toString(),
      goals: data.goals,
      country: data.country,
      date_of_birth: data.DoB,
      federation: data.federation ?? null,
      weight_class: data.weightClass ?? null,
      primary_sport: data.primarySport?.toString() ?? null,
      instagram_handle: data.instagramHandle ?? null,
      biography: data.biography ?? null,
    };

    // 1) Local first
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

    // 2) Offline => outbox
    if (!(await isOnline())) {
      await outboxLocalRepo.enqueue(
        "athlete_profiles",
        userId,
        "upsert",
        payload
      );
      return;
    }

    const { error } = await supabase.from("athlete_profiles").upsert(payload);
    if (error) {
      await athleteProfileLocalRepo.setSyncError(userId, error.message);
      throw error;
    }

    await athleteProfileLocalRepo.markClean(userId);
  }

  // -------------------- onboarding: coach --------------------
  async completeCoachOnboarding(userId: string, data: CoachOnBoardingData) {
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

    // 1) Local first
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

    // 2) Offline => outbox
    if (!(await isOnline())) {
      await outboxLocalRepo.enqueue(
        "coach_profiles",
        userId,
        "upsert",
        payload
      );
      return;
    }

    const { error } = await supabase.from("coach_profiles").upsert(payload);
    if (error) {
      await coachProfileLocalRepo.setSyncError(userId, error.message);
      throw error;
    }

    await coachProfileLocalRepo.markClean(userId);
  }

  // -------------------- onboarding status --------------------
  async hasCompletedOnboarding(userId: string): Promise<boolean> {
    const localProfile = await profileLocalRepo.getById(userId);
    const role = (localProfile?.role as any) ?? null;
    if (!role) return false;

    const localCheck = async () => {
      if (role === "athlete") {
        const athlete = await athleteProfileLocalRepo.getById(userId);
        if (!athlete) return false;

        const goals = this.safeParseArray((athlete as any).goals_json);
        const genderOk = !!(athlete as any).gender;
        const experienceOk = !!(athlete as any).experience_level;
        const goalsOk = goals.length > 0;
        const h = Number((athlete as any).height_cm);
        const heightOk = Number.isFinite(h);
        console.log(
          "ONBOARDING: ",
          genderOk && experienceOk && goalsOk && heightOk
        );
        return genderOk && experienceOk && goalsOk && heightOk;
      }

      const coach = await coachProfileLocalRepo.getById(userId);
      if (!coach) return false;

      const specialties = this.safeParseArray((coach as any).specialties_json);
      const levels = this.safeParseArray((coach as any).athlete_levels_json);
      const y = Number((coach as any).years_coaching);
      const yearsOk = Number.isFinite(y) && y >= 0;

      return yearsOk && specialties.length > 0 && levels.length > 0;
    };

    const localDone = await localCheck();
    if (!(await isOnline())) return localDone;

    // If online: refresh caches so we stay accurate
    try {
      await userService.hydrateUserFromServer(userId);
    } catch (e) {
      console.log("Onboarding refresh failed (ok):", e);
    }

    return await localCheck();
  }

  // -------------------- cancel onboarding / delete account --------------------
  async cancelOnboarding() {
    const { data: userRes, error: userErr } = await supabase.auth.getUser();
    if (userErr) throw userErr;

    const user = userRes.user;
    if (!user) return;

    const userId = user.id;
    if (!(await isOnline())) {
      // Option A: require online (recommended)
      throw new Error("You must be online to delete your account.");
    }

    try {
      const { error: fnErr } = await supabase.functions.invoke("delete-self");
      if (fnErr) throw fnErr;
    } finally {
      await this.purgeLocalUserData(userId).catch((e) =>
        console.log("Local purge failed (non-fatal):", e)
      );
    }

    await supabase.auth.signOut();
    await debugDumpLocalTables();
  }

  // -------------------- local helpers (merged from *.local.ts) --------------------
  private async seedLocalStubsOnSignup(params: {
    userId: string;
    email: string;
    signUpData: SignUpData;
  }) {
    const { userId, email, signUpData } = params;
    const db = await getDb();
    const now = new Date().toISOString();

    await profileLocalRepo.upsert(
      {
        id: userId,
        first_name: signUpData.firstName,
        last_name: signUpData.lastName,
        email,
        role: signUpData.role as LocalUserRole,
        is_active: 1,
        created_at: now,
        updated_at: now,
      },
      { source: "remote" }
    );

    await db.execAsync("BEGIN;");
    try {
      if (signUpData.role === "athlete") {
        await db.runAsync(
          `INSERT INTO athlete_profiles (id, dirty, last_modified_at)
           VALUES (?, 0, ?)
           ON CONFLICT(id) DO NOTHING`,
          [userId, now]
        );
      } else {
        await db.runAsync(
          `INSERT INTO coach_profiles (id, dirty, last_modified_at)
           VALUES (?, 0, ?)
           ON CONFLICT(id) DO NOTHING`,
          [userId, now]
        );
      }
      await db.execAsync("COMMIT;");
    } catch (e) {
      await db.execAsync("ROLLBACK;");
      throw e;
    }
  }

  private async purgeLocalUserData(userId: string) {
    const db = await getDb();

    await db.execAsync("BEGIN;");
    try {
      await db.runAsync(`DELETE FROM athlete_profiles WHERE id = ?`, [userId]);
      await db.runAsync(`DELETE FROM coach_profiles WHERE id = ?`, [userId]);
      await db.runAsync(`DELETE FROM profiles WHERE id = ?`, [userId]);

      await db.runAsync(`DELETE FROM outbox WHERE record_id = ?`, [userId]);
      await db.runAsync(`DELETE FROM sync_state`, []);

      await db.execAsync("COMMIT;");
    } catch (e) {
      await db.execAsync("ROLLBACK;");
      throw e;
    }
  }

  private safeParseArray(json: string | null): any[] {
    try {
      const v = JSON.parse(json ?? "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }
}

export const authService = new AuthService();
