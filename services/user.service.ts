// services/user.service.ts
// Consolidates:
// - profile.service.ts
// - athlete.profile.service.ts
// - coach.profile.service.ts
// - hydration.service.ts
// - athlete.update.service.ts
// - coach.update.service.ts

import { getDb } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import { athleteProfileLocalRepo } from "@/repos/athleteProfile.local.repo";
import { coachProfileLocalRepo } from "@/repos/coachProfile.local.repo";
import { outboxLocalRepo } from "@/repos/outbox.local.repo";
import { profileLocalRepo } from "@/repos/profile.local.repo";
import {
  LocalWorkoutLogStatus,
  workoutLocalRepo,
} from "@/repos/workout.local.repo";
import { workoutExerciseMetricsLocalRepo } from "@/repos/workoutExerciseMetrics.local.repo";
import { workoutExerciseLocalRepo } from "@/repos/workoutExercises.local.repo";
import { workoutMetricsLocalRepo } from "@/repos/workoutMetrics.local.repo";
import {
  SetType,
  WeightUnit,
  workoutSetLocalRepo,
} from "@/repos/workoutSets.local.repo";
import { syncService } from "@/services/sync.service";
import type {
  AthleteProfile,
  CoachProfile,
  CoachingFormat,
  Profile,
} from "@/types/database.types";
import NetInfo from "@react-native-community/netinfo";

// -------------------- network --------------------
export async function isOnline() {
  const s = await NetInfo.fetch();
  return s.isConnected === true;
}

// -------------------- small helpers --------------------
function safeJsonStringArray(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}

function normalizeRemoteArray(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (typeof value === "string") return safeJsonStringArray(value); // fallback if ever stringified
  return [];
}

function normalizeHandle(v: string) {
  return v.trim().replace(/^@/, "");
}

function uniqueStrings(arr: string[]) {
  return Array.from(new Set(arr.map((s) => String(s).trim()).filter(Boolean)));
}

function parseOptionalInt(v: string): number | null {
  const t = String(v ?? "").trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return Math.floor(n);
}

function parseOptionalFloat(v: string): number | null {
  const t = String(v ?? "").trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return n;
}

/**
 * Accepts:
 * - "YYYY-MM-DD"
 * - ISO strings
 * Returns "YYYY-MM-DD" or null.
 */
function parseOptionalDateYmd(v: string): string | null {
  const t = String(v ?? "").trim();
  if (!t) return null;
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

// -------------------- local mappings --------------------
function localToProfile(row: any): Profile {
  return {
    ...row,
    is_active: row.is_active === 1,
  } as Profile;
}

function profileToLocalInput(p: Profile) {
  return {
    id: p.id,
    first_name: p.first_name,
    last_name: p.last_name,
    email: p.email,
    role: p.role as any,
    is_active: (p.is_active ? 1 : 0) as 0 | 1,
    avatar_url: p.avatar_url ?? null,
    last_seen_at: p.last_seen_at ?? null,
    created_at: (p.created_at as any) ?? null,
    updated_at: (p.updated_at as any) ?? null,
  };
}

function localToAthleteProfile(row: any): AthleteProfile {
  return {
    id: row.id,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
    date_of_birth: row.date_of_birth ?? null,
    gender: row.gender ?? null,
    height_cm: row.height_cm ?? null,
    weight_unit: row.weight_unit ?? null,
    distance_unit: row.distance_unit ?? null,
    experience_level: row.experience_level ?? null,
    goals: safeJsonStringArray(row.goals_json),
    federation: row.federation ?? null,
    country: row.country ?? null,
    biography: row.biography ?? null,
    weight_class: row.weight_class ?? null,
    primary_sport: row.primary_sport ?? null,
    instagram_handle: row.instagram_handle ?? null,
  };
}

function athleteProfileToLocalInput(p: AthleteProfile) {
  const now = new Date().toISOString();
  return {
    id: p.id,
    created_at: p.created_at ?? now,
    date_of_birth: p.date_of_birth ?? null,
    gender: p.gender ?? null,
    height_cm: p.height_cm ?? null,
    weight_unit: p.weight_unit ?? null,
    distance_unit: p.distance_unit ?? null,
    experience_level: p.experience_level ?? null,
    goals_json: JSON.stringify(p.goals ?? []),
    federation: p.federation ?? null,
    country: p.country ?? null,
    biography: p.biography ?? null,
    weight_class: p.weight_class ?? null,
    primary_sport: p.primary_sport ?? null,
    instagram_handle: p.instagram_handle ?? null,
    updated_at: p.updated_at ?? now,
  };
}

function localToCoachProfile(row: any): CoachProfile {
  return {
    id: row.id,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
    years_coaching: row.years_coaching ?? null,
    biography: row.biography ?? null,
    specialties: safeJsonStringArray(row.specialties_json),
    coaching_format: (row.coaching_format ?? null) as CoachingFormat | null,
    accepting_new: row.accepting_new === 1,
    athlete_levels: safeJsonStringArray(row.athlete_levels_json),
    location: row.location ?? null,
    instagram_handle: row.instagram_handle ?? null,
    monthly_rate: row.monthly_rate ?? null,
    website: row.website ?? null,
    certifications: row.certifications ?? null,
    gender: row.gender ?? null,
  };
}

function coachProfileToLocalInput(p: CoachProfile) {
  const now = new Date().toISOString();
  return {
    id: p.id,
    created_at: p.created_at ?? now,
    years_coaching: p.years_coaching ?? null,
    biography: p.biography ?? null,
    specialties_json: JSON.stringify(p.specialties ?? []),
    coaching_format: p.coaching_format ?? null,
    accepting_new: (p.accepting_new ? 1 : 0) as 0 | 1,
    athlete_levels_json: JSON.stringify(p.athlete_levels ?? []),
    location: p.location ?? null,
    instagram_handle: p.instagram_handle ?? null,
    monthly_rate: p.monthly_rate ?? null,
    website: p.website ?? null,
    certifications: p.certifications ?? null,
    updated_at: p.updated_at ?? now,
    gender: p.gender ?? null,
  };
}

// -------------------- edit DTOs (decouple UI from services) --------------------
export type AthleteProfileDraft = {
  first_name: string;
  last_name: string;
  date_of_birth: string; // "YYYY-MM-DD" (recommended)
  gender: string;
  height_cm: string; // stored/edited as text, parsed to number
  weight_unit: string;
  distance_unit: string;
  experience_level: string;
  goals: string[];
  federation: string;
  country: string;
  biography: string;
  weight_class: string;
  primary_sport: string;
  instagram_handle: string;
};

export type CoachProfileDraft = {
  first_name: string;
  last_name: string;
  years_coaching: string;
  coaching_format: CoachingFormat | "";
  accepting_new: boolean;
  specialties: string[];
  athlete_levels: string[];
  monthly_rate: string;
  location: string;
  biography: string;
  instagram_handle: string;
  website: string;
  certifications: string;
};

function chunk<T>(arr: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function mapWorkoutStatus(remote: any): LocalWorkoutLogStatus {
  const s = String(remote ?? "").toLowerCase();
  if (s === "draft") return "draft";
  if (s === "in_progress") return "in_progress";
  if (s === "completed") return "completed";

  // remote might use discarded/canceled/cancelled
  if (s === "discarded" || s === "canceled" || s === "cancelled")
    return "cancelled";

  return "completed";
}

function mapWeightUnit(remote: any): WeightUnit | null {
  if (remote == null) return null;
  const s = String(remote).toLowerCase();
  if (s === "kg" || s === "kgs") return "kg";
  if (s === "lb" || s === "lbs") return "lbs";
  return null;
}

function mapSetType(remote: any): SetType {
  const s = String(remote ?? "").toLowerCase();
  if (s === "warmup") return "warmup";
  if (s === "working") return "working";
  if (s === "backoff") return "backoff";
  if (s === "amrap") return "amrap";
  if (s === "other") return "other";
  return "working";
}

function asJsonString(v: any): string | null {
  if (v == null) return null;
  if (typeof v === "string") return v;
  try {
    return JSON.stringify(v);
  } catch {
    return null;
  }
}

class UserService {
  // ---------- profile ----------
  async getProfile(
    userId: string,
    opts: { refresh?: boolean } = {}
  ): Promise<Profile | null> {
    const localRow = await profileLocalRepo.getById(userId);
    const local = localRow ? localToProfile(localRow) : null;

    if (local && !opts.refresh) return local;
    if (!(await isOnline())) return local;

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      if (local) return local;
      throw error;
    }

    if (data) {
      await profileLocalRepo.upsert(profileToLocalInput(data as Profile), {
        source: "remote",
      });
      return data as Profile;
    }

    return local;
  }

  // ---------- role profiles ----------
  async getAthleteProfile(
    userId: string,
    opts: { refresh?: boolean } = {}
  ): Promise<AthleteProfile | null> {
    const localRow = await athleteProfileLocalRepo.getById(userId);
    const local = localRow ? localToAthleteProfile(localRow) : null;

    // never clobber dirty local edits
    if ((localRow as any)?.dirty === 1) return local;
    if (local && !opts.refresh) return local;
    if (!(await isOnline())) return local;

    const { data, error } = await supabase
      .from("athlete_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      if (local) return local;
      throw error;
    }
    if (!data) return local;

    const normalized: AthleteProfile = {
      id: data.id,
      created_at: (data as any).created_at ?? null,
      updated_at: (data as any).updated_at ?? null,
      date_of_birth: (data as any).date_of_birth ?? null,
      gender: (data as any).gender ?? null,
      height_cm: (data as any).height_cm ?? null,
      weight_unit: (data as any).weight_unit ?? null,
      distance_unit: (data as any).distance_unit ?? null,
      experience_level: (data as any).experience_level ?? null,
      goals: normalizeRemoteArray((data as any).goals),
      federation: (data as any).federation ?? null,
      country: (data as any).country ?? null,
      biography: (data as any).biography ?? null,
      weight_class: (data as any).weight_class ?? null,
      primary_sport: (data as any).primary_sport ?? null,
      instagram_handle: (data as any).instagram_handle ?? null,
    };

    await athleteProfileLocalRepo.upsert(
      athleteProfileToLocalInput(normalized),
      { source: "remote" }
    );
    return normalized;
  }

  async getCoachProfile(
    userId: string,
    opts: { refresh?: boolean } = {}
  ): Promise<CoachProfile | null> {
    const localRow = await coachProfileLocalRepo.getById(userId);
    const local = localRow ? localToCoachProfile(localRow) : null;

    // never clobber dirty local edits
    if ((localRow as any)?.dirty === 1) return local;
    if (local && !opts.refresh) return local;
    if (!(await isOnline())) return local;

    const { data, error } = await supabase
      .from("coach_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      if (local) return local;
      throw error;
    }
    if (!data) return local;

    const normalized: CoachProfile = {
      id: data.id,
      created_at: (data as any).created_at ?? null,
      updated_at: (data as any).updated_at ?? null,
      years_coaching: (data as any).years_coaching ?? null,
      biography: (data as any).biography ?? null,
      specialties: normalizeRemoteArray((data as any).specialties),
      coaching_format: ((data as any).coaching_format ??
        null) as CoachingFormat | null,
      accepting_new: Boolean((data as any).accepting_new),
      athlete_levels: normalizeRemoteArray((data as any).athlete_levels),
      location: (data as any).location ?? null,
      instagram_handle: (data as any).instagram_handle ?? null,
      monthly_rate: (data as any).monthly_rate ?? null,
      website: (data as any).website ?? null,
      certifications: (data as any).certifications ?? null,
      gender: (data as any).gender ?? null,
    };

    await coachProfileLocalRepo.upsert(coachProfileToLocalInput(normalized), {
      source: "remote",
    });
    return normalized;
  }

  // ---------- workouts hydration ----------
  private async hydrateWorkoutsFromServer(
    userId: string,
    opts?: { limit?: number }
  ) {
    if (!(await isOnline())) return;

    const limit = opts?.limit ?? 200; // keep login fast
    const pageSize = 200;

    // 1) Pull workouts (paged)
    const workouts: any[] = [];
    for (let from = 0; workouts.length < limit; from += pageSize) {
      const to = from + pageSize - 1;

      const { data, error } = await supabase
        .from("workouts")
        .select("*")
        .eq("athlete_id", userId)
        .order("ended_at", { ascending: false, nullsFirst: true })
        .order("updated_at", { ascending: false })
        .range(from, to);

      if (error) throw error;
      if (!data || data.length === 0) break;

      workouts.push(...data);
      if (data.length < pageSize) break;
    }

    if (workouts.length === 0) return;

    const workoutIds = workouts.map((w) => w.id).filter(Boolean);

    // 2) Pull workout_exercises for those workouts (chunked)
    const workoutExercises: any[] = [];
    for (const ids of chunk(workoutIds, 100)) {
      const { data, error } = await supabase
        .from("workout_exercises")
        .select("*")
        .in("workout_id", ids)
        .order("workout_id", { ascending: true })
        .order("order_index", { ascending: true });

      if (error) throw error;
      if (data?.length) workoutExercises.push(...data);
    }

    const workoutExerciseIds = workoutExercises
      .map((we) => we.id)
      .filter(Boolean);

    // 3) Pull workout_sets (chunked)
    const workoutSets: any[] = [];
    for (const ids of chunk(workoutExerciseIds, 200)) {
      const { data, error } = await supabase
        .from("workout_sets")
        .select("*")
        .in("workout_exercise_id", ids)
        .order("workout_exercise_id", { ascending: true })
        .order("order_index", { ascending: true });

      if (error) throw error;
      if (data?.length) workoutSets.push(...data);
    }

    // 4) Optional metrics (keep these blocks only if you actually have these remote tables)
    const workoutMetrics: any[] = [];
    for (const ids of chunk(workoutIds, 200)) {
      const { data, error } = await supabase
        .from("workout_metrics")
        .select("*")
        .in("workout_id", ids);

      if (error) throw error;
      if (data?.length) workoutMetrics.push(...data);
    }

    const workoutExerciseMetrics: any[] = [];
    for (const ids of chunk(workoutExerciseIds, 200)) {
      const { data, error } = await supabase
        .from("workout_exercise_metrics")
        .select("*")
        .in("workout_exercise_id", ids);

      if (error) throw error;
      if (data?.length) workoutExerciseMetrics.push(...data);
    }

    // 5) Upsert locally in one transaction
    const db = await getDb();
    await db.execAsync("BEGIN;");
    try {
      // Workouts
      for (const w of workouts) {
        const started_at =
          w.started_at ?? w.created_at ?? new Date().toISOString();

        await workoutLocalRepo.upsert(
          {
            id: w.id,
            athlete_id: w.athlete_id,
            status: mapWorkoutStatus(w.status),
            title_snapshot: w.title_snapshot ?? "Workout",
            started_at,
            ended_at: w.ended_at ?? null,
            duration_sec: w.duration_sec ?? null,
            template_id: w.template_id ?? null,
            notes: w.notes ?? null,
          },
          { source: "remote" }
        );
      }

      // Workout exercises
      for (const we of workoutExercises) {
        await workoutExerciseLocalRepo.upsert(
          {
            id: we.id,
            workout_id: we.workout_id,
            name_snapshot: we.name_snapshot ?? "Exercise",
            order_index: we.order_index ?? 0,

            exercise_source: we.exercise_source ?? null,
            exercise_id: we.exercise_id ?? null,
            category_snapshot: we.category_snapshot ?? null,
            equipment_snapshot: we.equipment_snapshot ?? null,
            variation_snapshot: we.variation_snapshot ?? null,
            notes: we.notes ?? null,
          },
          { source: "remote" }
        );
      }

      // Workout sets
      for (const ws of workoutSets) {
        await workoutSetLocalRepo.upsert(
          {
            id: ws.id,
            workout_exercise_id: ws.workout_exercise_id,
            order_index: ws.order_index ?? 0,
            set_type: mapSetType(ws.set_type),
            is_completed: ws.is_completed ? 1 : 0,

            reps: ws.reps ?? null,
            weight: ws.weight ?? null,
            weight_unit: mapWeightUnit(ws.weight_unit),
            rpe: ws.rpe ?? null,
            rir: ws.rir ?? null,
            rest_sec: ws.rest_sec ?? null,
            tempo: ws.tempo ?? null,
            notes: ws.notes ?? null,
          },
          { source: "remote" }
        );
      }

      // Workout metrics (optional)
      for (const m of workoutMetrics) {
        await workoutMetricsLocalRepo.upsert(
          {
            workout_id: m.workout_id,
            exercise_count: m.exercise_count ?? 0,
            set_count_total: m.set_count_total ?? 0,
            set_count_completed: m.set_count_completed ?? 0,
            rep_count_total: m.rep_count_total ?? 0,
            total_weight: m.total_weight ?? 0,
            max_weight: m.max_weight ?? null,
            avg_rpe: m.avg_rpe ?? null,
            has_notes: m.has_notes ? 1 : 0,
            total_weight_by_category_json: asJsonString(
              m.total_weight_by_category_json ?? m.total_weight_by_category
            ),
            set_count_by_category_json: asJsonString(
              m.set_count_by_category_json ?? m.set_count_by_category
            ),
          },
          { source: "remote" }
        );
      }

      // Workout exercise metrics (optional)
      for (const em of workoutExerciseMetrics) {
        await workoutExerciseMetricsLocalRepo.upsert(
          {
            workout_exercise_id: em.workout_exercise_id,
            set_count_total: em.set_count_total ?? 0,
            set_count_completed: em.set_count_completed ?? 0,
            rep_count_total: em.rep_count_total ?? 0,
            total_weight: em.total_weight ?? 0,
            max_weight: em.max_weight ?? null,
            avg_rpe: em.avg_rpe ?? null,
            top_set_e1rm: em.top_set_e1rm ?? null,
          },
          { source: "remote" }
        );
      }

      await db.execAsync("COMMIT;");
    } catch (e) {
      await db.execAsync("ROLLBACK;");
      throw e;
    }
  }

  /**
   * Convenience: pulls profile + whichever role-profile applies, writing into SQLite.
   * Safe w/ offline (no-op) and safe w/ dirty role rows (won't overwrite).
   */
  async hydrateUserFromServer(userId: string) {
    if (!(await isOnline())) return;

    const profile = await this.getProfile(userId, { refresh: true });
    if (!profile) return;

    if (profile.role === "athlete") {
      await this.getAthleteProfile(userId, { refresh: true });

      // hydrate workout history on login for athletes
      await this.hydrateWorkoutsFromServer(userId, { limit: 200 });
    } else {
      await this.getCoachProfile(userId, { refresh: true });

      // If coaches should also see their own logged workouts, uncomment:
      // await this.hydrateWorkoutsFromServer(userId, { limit: 200 });
    }
  }

  // ---------- edits ----------
  async saveAthleteProfileEdits(args: {
    profile: Profile;
    athleteProfile: AthleteProfile | null;
    draft: AthleteProfileDraft;
  }) {
    const now = new Date().toISOString();

    const first_name = args.draft.first_name.trim();
    const last_name = args.draft.last_name.trim();
    if (!first_name) throw new Error("First name is required");
    if (!last_name) throw new Error("Last name is required");

    const date_of_birth = parseOptionalDateYmd(args.draft.date_of_birth);
    const height_cm = parseOptionalFloat(args.draft.height_cm);

    const gender = args.draft.gender.trim() || null;
    const weight_unit = args.draft.weight_unit.trim() || null;
    const distance_unit = args.draft.distance_unit.trim() || null;
    const experience_level = (args.draft.experience_level || "").trim() || null;

    const goals = uniqueStrings(args.draft.goals ?? []);

    const federation = args.draft.federation.trim() || null;
    const country = args.draft.country.trim() || null;
    const biography = args.draft.biography.trim() || null;
    const weight_class = args.draft.weight_class.trim() || null;
    const primary_sport = args.draft.primary_sport.trim() || null;

    const instagram_handle = normalizeHandle(args.draft.instagram_handle);
    const instagram_handleOrNull = instagram_handle ? instagram_handle : null;

    // 1) Local upsert first (mark dirty)
    await profileLocalRepo.upsert(
      {
        id: args.profile.id,
        first_name,
        last_name,
        email: args.profile.email,
        role: args.profile.role as any,
        is_active: (args.profile.is_active ? 1 : 0) as 0 | 1,
        avatar_url: args.profile.avatar_url ?? null,
        last_seen_at: args.profile.last_seen_at ?? null,
        created_at: (args.profile.created_at as any)?.toString?.() ?? now,
        updated_at: now,
      },
      { source: "local" }
    );

    const created_at = args.athleteProfile?.created_at ?? now;

    await athleteProfileLocalRepo.upsert(
      {
        id: args.profile.id,
        created_at,
        updated_at: now,
        date_of_birth,
        gender,
        height_cm,
        weight_unit,
        distance_unit,
        experience_level,
        goals_json: JSON.stringify(goals),
        federation,
        country,
        biography,
        weight_class,
        primary_sport,
        instagram_handle: instagram_handleOrNull,
      },
      { source: "local" }
    );

    // 2) Enqueue outbox rows (server payloads)
    await outboxLocalRepo.enqueue("profiles", args.profile.id, "upsert", {
      id: args.profile.id,
      first_name,
      last_name,
      updated_at: now,
    });

    await outboxLocalRepo.enqueue(
      "athlete_profiles",
      args.profile.id,
      "upsert",
      {
        id: args.profile.id,
        date_of_birth,
        gender,
        height_cm,
        weight_unit,
        distance_unit,
        experience_level,
        goals,
        federation,
        country,
        biography,
        weight_class,
        primary_sport,
        instagram_handle: instagram_handleOrNull,
      }
    );

    await syncService.kick();
  }

  async saveCoachProfileEdits(args: {
    profile: Profile;
    coachProfile: CoachProfile | null;
    draft: CoachProfileDraft;
  }) {
    const now = new Date().toISOString();

    const first_name = args.draft.first_name.trim();
    const last_name = args.draft.last_name.trim();
    if (!first_name) throw new Error("First name is required");
    if (!last_name) throw new Error("Last name is required");

    const years_coaching = parseOptionalInt(args.draft.years_coaching);
    const monthly_rate = parseOptionalFloat(args.draft.monthly_rate);

    const specialties = uniqueStrings(args.draft.specialties ?? []);
    const athlete_levels = uniqueStrings(args.draft.athlete_levels ?? []);

    const coaching_format = (args.draft.coaching_format ||
      null) as CoachingFormat | null;

    const instagram_handle = normalizeHandle(args.draft.instagram_handle);
    const website = (args.draft.website || "").trim();
    const certifications = (args.draft.certifications || "").trim();

    // 1) Local upsert first
    await profileLocalRepo.upsert(
      {
        id: args.profile.id,
        first_name,
        last_name,
        email: args.profile.email,
        role: args.profile.role as any,
        is_active: (args.profile.is_active ? 1 : 0) as 0 | 1,
        avatar_url: args.profile.avatar_url ?? null,
        last_seen_at: args.profile.last_seen_at ?? null,
        created_at: (args.profile.created_at as any)?.toString?.() ?? now,
        updated_at: now,
      },
      { source: "local" }
    );

    const created_at = args.coachProfile?.created_at ?? now;

    await coachProfileLocalRepo.upsert(
      {
        id: args.profile.id,
        created_at,
        updated_at: now,
        years_coaching,
        coaching_format,
        accepting_new: (args.draft.accepting_new ? 1 : 0) as 0 | 1,
        specialties_json: JSON.stringify(specialties),
        athlete_levels_json: JSON.stringify(athlete_levels),
        monthly_rate,
        location: args.draft.location?.trim() || null,
        biography: args.draft.biography?.trim() || null,
        instagram_handle: instagram_handle || null,
        website: website || null,
        certifications: certifications || null,
        gender: args.coachProfile?.gender ?? null,
      },
      { source: "local" }
    );

    // 2) Outbox
    await outboxLocalRepo.enqueue("profiles", args.profile.id, "upsert", {
      id: args.profile.id,
      first_name,
      last_name,
      updated_at: now,
    });

    await outboxLocalRepo.enqueue("coach_profiles", args.profile.id, "upsert", {
      id: args.profile.id,
      years_coaching,
      biography: args.draft.biography?.trim() || null,
      specialties,
      coaching_format,
      accepting_new: args.draft.accepting_new,
      athlete_levels,
      location: args.draft.location?.trim() || null,
      instagram_handle: instagram_handle || null,
      monthly_rate,
      website: website || null,
      certifications: certifications || null,
      updated_at: now,
    });

    await syncService.kick();
  }
}

export const userService = new UserService();

// ----- Backwards-compatible named exports (minimize refactor churn) -----
export const hydrateUserFromServer = (userId: string) =>
  userService.hydrateUserFromServer(userId);
export const saveAthleteProfileEdits = (args: {
  profile: Profile;
  athleteProfile: AthleteProfile | null;
  draft: AthleteProfileDraft;
}) => userService.saveAthleteProfileEdits(args);
export const saveCoachProfileEdits = (args: {
  profile: Profile;
  coachProfile: CoachProfile | null;
  draft: CoachProfileDraft;
}) => userService.saveCoachProfileEdits(args);
