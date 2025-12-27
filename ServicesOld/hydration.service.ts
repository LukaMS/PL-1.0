import { getDb } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import NetInfo from "@react-native-community/netinfo";

import { athleteProfileLocalRepo } from "@/repos/athleteProfile.local.repo";
import { coachProfileLocalRepo } from "@/repos/coachProfile.local.repo";
import { profileLocalRepo } from "@/repos/profile.local.repo";

import {
  LocalWorkoutLogStatus,
  workoutLocalRepo,
} from "@/repos/workout.local.repo";
import { workoutExerciseMetricsLocalRepo } from "@/repos/workoutExerciseMetrics.local.repo";
import { workoutExerciseLocalRepo } from "@/repos/workoutExercises.local.repo";
import { workoutMetricsLocalRepo } from "@/repos/workoutMetrics.local.repo";
import { workoutSetLocalRepo } from "@/repos/workoutSets.local.repo";

async function isOnline() {
  const s = await NetInfo.fetch();
  return s.isConnected === true;
}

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

  // Your DB comment says "discarded" but your TS union uses "cancelled".
  if (s === "discarded" || s === "canceled" || s === "cancelled")
    return "cancelled";

  // fallback
  return "completed";
}

function mapWeightUnit(remote: any): "kg" | "lbs" | null {
  if (remote == null) return null;
  const s = String(remote).toLowerCase();
  if (s === "kg" || s === "kgs") return "kg";
  if (s === "lb" || s === "lbs") return "lbs";
  return null;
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

/**
 * Hydrate workouts (and normalized children) for this user.
 * Designed to run on login after profile hydration.
 */
async function hydrateWorkoutsFromServer(
  userId: string,
  opts?: { limit?: number }
) {
  const limit = opts?.limit ?? 200; // keep login fast; bump later if you want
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

  // 3) Pull workout_sets for those workout_exercises (chunked)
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

  // 4) Optional: Pull metrics (if you created these remote tables)
  const workoutMetrics: any[] = [];
  for (const ids of chunk(workoutIds, 200)) {
    const { data, error } = await supabase
      .from("workout_metrics")
      .select("*")
      .in("workout_id", ids);

    // If you *don’t* have remote metrics tables yet, remove this whole block.
    if (error) throw error;
    if (data?.length) workoutMetrics.push(...data);
  }

  const workoutExerciseMetrics: any[] = [];
  for (const ids of chunk(workoutExerciseIds, 200)) {
    const { data, error } = await supabase
      .from("workout_exercise_metrics")
      .select("*")
      .in("workout_exercise_id", ids);

    // If you *don’t* have remote metrics tables yet, remove this whole block.
    if (error) throw error;
    if (data?.length) workoutExerciseMetrics.push(...data);
  }

  // 5) Upsert locally in one transaction for speed
  const db = await getDb();
  await db.execAsync("BEGIN;");
  try {
    // Workouts
    for (const w of workouts) {
      await workoutLocalRepo.upsert(
        {
          id: w.id,
          athlete_id: w.athlete_id,
          status: mapWorkoutStatus(w.status),
          title_snapshot: w.title_snapshot ?? "Workout",
          template_id: w.template_id ?? null,
          notes: w.notes ?? null,
          started_at: w.started_at,
          ended_at: w.ended_at ?? null,
          duration_sec: w.duration_sec ?? null,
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
          exercise_source: we.exercise_source ?? null,
          exercise_id: we.exercise_id ?? null,
          name_snapshot: we.name_snapshot,
          category_snapshot: we.category_snapshot ?? null,
          equipment_snapshot: we.equipment_snapshot ?? null,
          variation_snapshot: we.variation_snapshot ?? null,
          notes: we.notes ?? null,
          order_index: we.order_index ?? 0,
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
          set_type: ws.set_type ?? "working",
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

    // Workout metrics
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

    // Workout exercise metrics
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
 * Pulls the signed-in user's server state into SQLite.
 * Call this right after successful sign-in (or SIGNED_IN auth event).
 */
export async function hydrateUserFromServer(userId: string) {
  if (!(await isOnline())) return;

  // 1) profiles
  const { data: profile, error: pErr } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (pErr) throw pErr;
  if (!profile) return;

  await profileLocalRepo.upsert(
    {
      id: profile.id,
      first_name: profile.first_name,
      last_name: profile.last_name,
      email: profile.email,
      role: profile.role,
      is_active: profile.is_active ? 1 : 0,
      avatar_url: profile.avatar_url ?? null,
      last_seen_at: profile.last_seen_at ?? null,
      created_at: profile.created_at ?? null,
      updated_at: profile.updated_at ?? null,
    },
    { source: "remote" }
  );

  // 2) role table
  if (profile.role === "athlete") {
    const { data: ath, error: aErr } = await supabase
      .from("athlete_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (aErr) throw aErr;

    if (ath) {
      await athleteProfileLocalRepo.upsert(
        {
          id: userId,
          date_of_birth: ath.date_of_birth ?? null,
          gender: ath.gender ?? null,
          height_cm: ath.height_cm ?? null,
          weight_unit: ath.weight_unit ?? null,
          distance_unit: ath.distance_unit ?? null,
          experience_level: ath.experience_level ?? null,
          goals_json: JSON.stringify(ath.goals ?? []),
          federation: ath.federation ?? null,
          country: ath.country ?? null,
          biography: ath.biography ?? null,
          weight_class: ath.weight_class ?? null,
          primary_sport: ath.primary_sport ?? null,
          instagram_handle: ath.instagram_handle ?? null,
          updated_at: new Date().toISOString(),
        },
        { source: "remote" }
      );
    }
  } else {
    const { data: coach, error: cErr } = await supabase
      .from("coach_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (cErr) throw cErr;

    if (coach) {
      await coachProfileLocalRepo.upsert(
        {
          id: userId,
          years_coaching: coach.years_coaching ?? null,
          coaching_format: coach.coaching_format ?? null,
          accepting_new:
            coach.accepting_new == null ? null : coach.accepting_new ? 1 : 0,
          specialties_json: JSON.stringify(coach.specialties ?? []),
          athlete_levels_json: JSON.stringify(coach.athlete_levels ?? []),
          monthly_rate: coach.monthly_rate ?? null,
          location: coach.location ?? null,
          biography: coach.biography ?? null,
          instagram_handle: coach.instagram_handle ?? null,
          website: coach.website ?? null,
          certifications: coach.certifications ?? null,
          gender: coach.gender ?? null,
          updated_at: new Date().toISOString(),
        },
        { source: "remote" }
      );
    }
  }

  // 3) workouts (history)
  // If you only want this for athletes, wrap in: if (profile.role === "athlete") { ... }
  await hydrateWorkoutsFromServer(userId, { limit: 200 });
}
