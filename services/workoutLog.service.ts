import { outboxLocalRepo } from "@/repos/outbox.local.repo";
import { workoutLogLocalRepo } from "@/repos/workoutLog.local.repo";
import {
  WorkoutAnalytics,
  WorkoutExercise,
  WorkoutLogPayload,
  WorkoutLogStatus,
  WorkoutSet,
} from "@/types/workout.types";
import * as Crypto from "expo-crypto";

function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? Crypto.randomUUID();
}

function safeNum(n: any): number | null {
  const v = typeof n === "string" ? Number(n) : n;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function computeWorkoutAnalytics(
  payload: WorkoutLogPayload
): WorkoutAnalytics {
  const volume_by_category: Record<string, number> = {};
  const sets_by_category: Record<string, number> = {};

  let set_count_total = 0;
  let set_count_completed = 0;
  let rep_count_total = 0;
  let total_volume = 0;
  let max_weight: number | null = null;

  let rpe_sum = 0;
  let rpe_n = 0;

  for (const ex of payload.exercises) {
    const cat = (ex.category_snapshot ?? "uncategorized").toLowerCase();

    set_count_total += ex.sets.length;
    sets_by_category[cat] = (sets_by_category[cat] ?? 0) + ex.sets.length;

    for (const s of ex.sets) {
      if (!s.completed) continue;
      set_count_completed += 1;

      const w = safeNum(s.weight);
      const r = safeNum(s.reps);
      const rpe = safeNum(s.rpe);

      if (r != null) rep_count_total += r;

      if (w != null && r != null) {
        const v = w * r;
        total_volume += v;
        volume_by_category[cat] = (volume_by_category[cat] ?? 0) + v;
        if (max_weight == null || w > max_weight) max_weight = w;
      }

      if (rpe != null) {
        rpe_sum += rpe;
        rpe_n += 1;
      }
    }
  }

  const has_notes = Boolean(payload.notes && payload.notes.trim().length > 0);

  return {
    exercise_count: payload.exercises.length,
    set_count_total,
    set_count_completed,
    rep_count_total,
    total_volume,
    max_weight,
    avg_rpe: rpe_n > 0 ? rpe_sum / rpe_n : null,
    volume_by_category,
    sets_by_category,
    has_notes,
  };
}

export type StartWorkoutInput = {
  athleteId: string;
  titleSnapshot: string;
  templateId?: string | null;
};

export class WorkoutLogService {
  async startWorkout(
    input: StartWorkoutInput
  ): Promise<{ id: string; payload: WorkoutLogPayload }> {
    const id = makeId();
    const startedAt = new Date().toISOString();

    const payload: WorkoutLogPayload = {
      title_snapshot: input.titleSnapshot,
      template_id: input.templateId ?? null,
      notes: null,
      started_at: startedAt,
      exercises: [],
    };

    await workoutLogLocalRepo.upsert(
      {
        id,
        athlete_id: input.athleteId,
        status: "in_progress",
        title_snapshot: input.titleSnapshot,
        template_id: input.templateId ?? null,
        started_at: startedAt,
        payload_json: JSON.stringify(payload),
        has_notes: 0,
      },
      { source: "local" }
    );

    return { id, payload };
  }

  async saveDraft(opts: {
    workoutLogId: string;
    athleteId: string;
    status?: WorkoutLogStatus;
    titleSnapshot?: string;
    payload: WorkoutLogPayload;
  }): Promise<void> {
    const analytics = computeWorkoutAnalytics(opts.payload);

    await workoutLogLocalRepo.upsert(
      {
        id: opts.workoutLogId,
        athlete_id: opts.athleteId,
        status: (opts.status ?? "in_progress") as any,
        title_snapshot: opts.titleSnapshot ?? opts.payload.title_snapshot,
        template_id: opts.payload.template_id ?? null,
        started_at: opts.payload.started_at,
        payload_json: JSON.stringify(opts.payload),

        exercise_count: analytics.exercise_count,
        set_count_total: analytics.set_count_total,
        set_count_completed: analytics.set_count_completed,
        rep_count_total: analytics.rep_count_total,
        total_volume: analytics.total_volume,
        max_weight: analytics.max_weight,
        avg_rpe: analytics.avg_rpe,
        volume_by_category_json: JSON.stringify(analytics.volume_by_category),
        sets_by_category_json: JSON.stringify(analytics.sets_by_category),
        has_notes: analytics.has_notes ? 1 : 0,
      },
      { source: "local" }
    );
  }

  async finishWorkout(opts: {
    workoutLogId: string;
    athleteId: string;
    payload: WorkoutLogPayload;
    endedAt?: string;
  }): Promise<void> {
    const endedAt = opts.endedAt ?? new Date().toISOString();
    const durationSec = Math.max(
      0,
      Math.floor(
        (new Date(endedAt).getTime() -
          new Date(opts.payload.started_at).getTime()) /
          1000
      )
    );

    const analytics = computeWorkoutAnalytics(opts.payload);

    // 1) single authoritative local write
    await workoutLogLocalRepo.upsert(
      {
        id: opts.workoutLogId,
        athlete_id: opts.athleteId,
        status: "completed",
        title_snapshot: opts.payload.title_snapshot,
        template_id: opts.payload.template_id ?? null,
        started_at: opts.payload.started_at,
        ended_at: endedAt,
        duration_sec: durationSec,
        payload_json: JSON.stringify(opts.payload),

        exercise_count: analytics.exercise_count,
        set_count_total: analytics.set_count_total,
        set_count_completed: analytics.set_count_completed,
        rep_count_total: analytics.rep_count_total,
        total_volume: analytics.total_volume,
        max_weight: analytics.max_weight,
        avg_rpe: analytics.avg_rpe,
        volume_by_category_json: JSON.stringify(analytics.volume_by_category),
        sets_by_category_json: JSON.stringify(analytics.sets_by_category),
        has_notes: analytics.has_notes ? 1 : 0,
      },
      { source: "local" }
    );

    // 2) enqueue supabase upsert
    await outboxLocalRepo.enqueueReplace(
      "workout_logs",
      opts.workoutLogId,
      "upsert",
      {
        id: opts.workoutLogId,
        athlete_id: opts.athleteId,
        status: "completed",
        title_snapshot: opts.payload.title_snapshot,
        template_id: opts.payload.template_id ?? null,
        started_at: opts.payload.started_at,
        ended_at: endedAt,
        duration_sec: durationSec,

        payload: opts.payload, // JSONB
        exercise_count: analytics.exercise_count,
        set_count_total: analytics.set_count_total,
        set_count_completed: analytics.set_count_completed,
        rep_count_total: analytics.rep_count_total,
        total_volume: analytics.total_volume,
        max_weight: analytics.max_weight,
        avg_rpe: analytics.avg_rpe,
        volume_by_category: analytics.volume_by_category,
        sets_by_category: analytics.sets_by_category,
        has_notes: analytics.has_notes,

        updated_at: new Date().toISOString(),
      }
    );
  }

  // Pure helpers (provider will use these, then call saveDraft at commit times)

  addExercise(
    payload: WorkoutLogPayload,
    ex: {
      ref: { source: "global" | "user"; id: string };
      name: string;
      category?: string | null;
    }
  ): WorkoutLogPayload {
    const next: WorkoutLogPayload = {
      ...payload,
      exercises: [...payload.exercises],
    };
    const workout_exercise_id = makeId();
    const order = next.exercises.length;

    const wex: WorkoutExercise = {
      workout_exercise_id,
      exercise_ref: ex.ref,
      name_snapshot: ex.name,
      category_snapshot: ex.category ?? null,
      order,
      sets: [],
      notes: null,
    };

    next.exercises.push(wex);
    return next;
  }

  addSet(
    payload: WorkoutLogPayload,
    workoutExerciseId: string
  ): WorkoutLogPayload {
    const exercises = payload.exercises.map((e) => {
      if (e.workout_exercise_id !== workoutExerciseId) return e;
      const nextSets = [...e.sets];
      const s: WorkoutSet = {
        set_id: makeId(),
        set_number: nextSets.length + 1,
        weight: null,
        reps: null,
        rpe: null,
        completed: false,
        created_at: new Date().toISOString(),
        completed_at: null,
      };
      nextSets.push(s);
      return { ...e, sets: nextSets };
    });
    return { ...payload, exercises };
  }

  updateSet(
    payload: WorkoutLogPayload,
    setId: string,
    updates: Partial<WorkoutSet>
  ): WorkoutLogPayload {
    const exercises = payload.exercises.map((e) => {
      let changed = false;
      const sets = e.sets.map((s) => {
        if (s.set_id !== setId) return s;
        changed = true;
        const next = { ...s, ...updates };
        if (typeof updates.completed === "boolean") {
          next.completed_at = updates.completed
            ? new Date().toISOString()
            : null;
        }
        return next;
      });
      return changed ? { ...e, sets } : e;
    });
    return { ...payload, exercises };
  }

  deleteSet(payload: WorkoutLogPayload, setId: string): WorkoutLogPayload {
    const exercises = payload.exercises.map((e) => {
      const filtered = e.sets.filter((s) => s.set_id !== setId);
      if (filtered.length === e.sets.length) return e;
      return {
        ...e,
        sets: filtered.map((s, idx) => ({ ...s, set_number: idx + 1 })),
      };
    });
    return { ...payload, exercises };
  }

  deleteExercise(
    payload: WorkoutLogPayload,
    workoutExerciseId: string
  ): WorkoutLogPayload {
    const exercises = payload.exercises
      .filter((e) => e.workout_exercise_id !== workoutExerciseId)
      .map((e, idx) => ({ ...e, order: idx }));
    return { ...payload, exercises };
  }

  updateNotes(payload: WorkoutLogPayload, text: string): WorkoutLogPayload {
    return { ...payload, notes: text };
  }
}

export const workoutLogService = new WorkoutLogService();
