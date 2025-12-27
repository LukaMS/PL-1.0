// services/workoutSave.service.ts
import { getDb } from "@/lib/db";
import { syncService } from "@/services/sync.service";

import { workoutLocalRepo } from "@/repos/workout.local.repo";
import { workoutExerciseLocalRepo } from "@/repos/workoutExercises.local.repo";
import { workoutSetLocalRepo } from "@/repos/workoutSets.local.repo";

import { workoutExerciseMetricsLocalRepo } from "@/repos/workoutExerciseMetrics.local.repo";
import { workoutMetricsLocalRepo } from "@/repos/workoutMetrics.local.repo";

function nowIso() {
  return new Date().toISOString();
}

export class WorkoutSaveService {
  /**
   * Finalizes the workout locally (status, ended_at, duration) + recomputes metrics,
   * then enqueues an outbox job "workout_save" and kicks the sync service.
   */
  async saveWorkout(workoutId: string): Promise<void> {
    const db = await getDb();
    const now = nowIso();

    // 1) finalize workout (ended_at + duration)
    const w = await workoutLocalRepo.getById(workoutId);
    if (!w) throw new Error("Workout not found");

    const started = new Date(w.started_at).getTime();
    const ended = Date.now();
    const durationSec = started
      ? Math.max(0, Math.floor((ended - started) / 1000))
      : null;

    await workoutLocalRepo.upsert(
      {
        id: workoutId,
        status: "completed",
        ended_at: now,
        duration_sec: durationSec,
      } as any,
      { source: "local" }
    );

    // 2) compute + upsert metrics (local)
    await this.computeAndUpsertMetrics(workoutId);

    // 3) enqueue outbox job (one-shot upload)
    await this.enqueueWorkoutSaveJob(workoutId);

    // 4) try upload immediately if online
    syncService.kick();
  }

  /**
   * Builds the RPC payload directly from local tables.
   * This is what SyncService should call when processing the outbox job.
   */
  async buildSavePayload(workoutId: string) {
    const workout = await workoutLocalRepo.getById(workoutId);
    if (!workout) throw new Error("Workout not found locally");

    const exercises = await workoutExerciseLocalRepo.listByWorkoutId(workoutId);
    const sets = await workoutSetLocalRepo.listByWorkoutId(workoutId);

    const workoutMetrics = await workoutMetricsLocalRepo.getByWorkoutId(
      workoutId
    );
    const exerciseMetrics =
      await workoutExerciseMetricsLocalRepo.listByWorkoutId(workoutId);

    return {
      workout: {
        id: workout.id,
        athlete_id: workout.athlete_id,
        status: workout.status,
        title_snapshot: workout.title_snapshot,
        template_id: workout.template_id,
        notes: workout.notes,
        started_at: workout.started_at,
        ended_at: workout.ended_at,
        duration_sec: workout.duration_sec,
      },
      exercises: exercises.map((e) => ({
        id: e.id,
        workout_id: e.workout_id,
        exercise_source: e.exercise_source,
        exercise_id: e.exercise_id,
        name_snapshot: e.name_snapshot,
        category_snapshot: e.category_snapshot,
        equipment_snapshot: e.equipment_snapshot,
        variation_snapshot: e.variation_snapshot,
        notes: e.notes,
        order_index: e.order_index,
      })),
      sets: sets.map((s) => ({
        id: s.id,
        workout_exercise_id: s.workout_exercise_id,
        order_index: s.order_index,
        set_type: s.set_type,
        is_completed: s.is_completed,
        reps: s.reps,
        weight: s.weight,
        weight_unit: s.weight_unit,
        rpe: s.rpe,
        rir: s.rir,
        rest_sec: s.rest_sec,
        tempo: s.tempo,
        notes: s.notes,
      })),
      workoutMetrics: workoutMetrics
        ? {
            workout_id: workoutMetrics.workout_id,
            exercise_count: workoutMetrics.exercise_count,
            set_count_total: workoutMetrics.set_count_total,
            set_count_completed: workoutMetrics.set_count_completed,
            rep_count_total: workoutMetrics.rep_count_total,
            total_weight: workoutMetrics.total_weight,
            max_weight: workoutMetrics.max_weight,
            avg_rpe: workoutMetrics.avg_rpe,
            has_notes: workoutMetrics.has_notes,
            total_weight_by_category_json:
              workoutMetrics.total_weight_by_category_json,
            set_count_by_category_json:
              workoutMetrics.set_count_by_category_json,
          }
        : null,
      exerciseMetrics: exerciseMetrics.map((m) => ({
        workout_exercise_id: m.workout_exercise_id,
        set_count_total: m.set_count_total,
        set_count_completed: m.set_count_completed,
        rep_count_total: m.rep_count_total,
        total_weight: m.total_weight,
        max_weight: m.max_weight,
        avg_rpe: m.avg_rpe,
        top_set_e1rm: m.top_set_e1rm,
      })),
    };
  }

  /**
   * Computes workout_metrics_local + workout_exercise_metrics_local from SQLite.
   * Uses your soft delete rules: exclude deleted_at rows.
   */
  async computeAndUpsertMetrics(workoutId: string): Promise<void> {
    const db = await getDb();

    // --- workout-level metrics
    const wm = await db.getFirstAsync<{
      exercise_count: number;
      set_count_total: number;
      set_count_completed: number;
      rep_count_total: number;
      total_weight: number;
      max_weight: number | null;
      avg_rpe: number | null;
      has_notes: number;
    }>(
      `
      SELECT
        -- exercise count (active)
        (SELECT COUNT(*) FROM workout_exercises_local we
          WHERE we.workout_id = ? AND we.deleted_at IS NULL
        ) AS exercise_count,

        -- set counts (active)
        (SELECT COUNT(*) FROM workout_sets_local ws
          JOIN workout_exercises_local we ON we.id = ws.workout_exercise_id
          WHERE we.workout_id = ? AND we.deleted_at IS NULL AND ws.deleted_at IS NULL
        ) AS set_count_total,

        (SELECT COUNT(*) FROM workout_sets_local ws
          JOIN workout_exercises_local we ON we.id = ws.workout_exercise_id
          WHERE we.workout_id = ? AND we.deleted_at IS NULL AND ws.deleted_at IS NULL AND ws.is_completed = 1
        ) AS set_count_completed,

        (SELECT COALESCE(SUM(COALESCE(ws.reps,0)),0) FROM workout_sets_local ws
          JOIN workout_exercises_local we ON we.id = ws.workout_exercise_id
          WHERE we.workout_id = ? AND we.deleted_at IS NULL AND ws.deleted_at IS NULL AND ws.is_completed = 1
        ) AS rep_count_total,

        (SELECT COALESCE(SUM(COALESCE(ws.weight,0) * COALESCE(ws.reps,0)),0) FROM workout_sets_local ws
          JOIN workout_exercises_local we ON we.id = ws.workout_exercise_id
          WHERE we.workout_id = ? AND we.deleted_at IS NULL AND ws.deleted_at IS NULL AND ws.is_completed = 1
        ) AS total_weight,

        (SELECT MAX(ws.weight) FROM workout_sets_local ws
          JOIN workout_exercises_local we ON we.id = ws.workout_exercise_id
          WHERE we.workout_id = ? AND we.deleted_at IS NULL AND ws.deleted_at IS NULL AND ws.is_completed = 1
        ) AS max_weight,

        (SELECT AVG(ws.rpe) FROM workout_sets_local ws
          JOIN workout_exercises_local we ON we.id = ws.workout_exercise_id
          WHERE we.workout_id = ? AND we.deleted_at IS NULL AND ws.deleted_at IS NULL AND ws.is_completed = 1 AND ws.rpe IS NOT NULL
        ) AS avg_rpe,

        (
          CASE WHEN
            (SELECT notes FROM workouts_local WHERE id = ?) IS NOT NULL
            OR EXISTS (SELECT 1 FROM workout_exercises_local we2 WHERE we2.workout_id = ? AND we2.deleted_at IS NULL AND we2.notes IS NOT NULL)
            OR EXISTS (
              SELECT 1 FROM workout_sets_local ws2
              JOIN workout_exercises_local we3 ON we3.id = ws2.workout_exercise_id
              WHERE we3.workout_id = ? AND we3.deleted_at IS NULL AND ws2.deleted_at IS NULL AND ws2.notes IS NOT NULL
            )
          THEN 1 ELSE 0 END
        ) AS has_notes
      `,
      [
        workoutId,
        workoutId,
        workoutId,
        workoutId,
        workoutId,
        workoutId,
        workoutId,
        workoutId,
        workoutId,
        workoutId,
        workoutId,
      ]
    );

    await workoutMetricsLocalRepo.upsert(
      {
        workout_id: workoutId,
        exercise_count: wm?.exercise_count ?? 0,
        set_count_total: wm?.set_count_total ?? 0,
        set_count_completed: wm?.set_count_completed ?? 0,
        rep_count_total: wm?.rep_count_total ?? 0,
        total_weight: wm?.total_weight ?? 0,
        max_weight: wm?.max_weight ?? null,
        avg_rpe: wm?.avg_rpe ?? null,
        has_notes: (wm?.has_notes ?? 0) as 0 | 1,
        // category rollups optional: keep null for now
        total_weight_by_category_json: null,
        set_count_by_category_json: null,
      },
      { source: "local" }
    );

    // --- exercise-instance metrics: wipe & recompute for workout
    await workoutExerciseMetricsLocalRepo.deleteByWorkoutId(workoutId);

    const perEx = await db.getAllAsync<{
      workout_exercise_id: string;
      set_count_total: number;
      set_count_completed: number;
      rep_count_total: number;
      total_weight: number;
      max_weight: number | null;
      avg_rpe: number | null;
      top_set_e1rm: number | null;
    }>(
      `
      SELECT
        we.id AS workout_exercise_id,
        COUNT(ws.id) AS set_count_total,
        SUM(CASE WHEN ws.is_completed = 1 THEN 1 ELSE 0 END) AS set_count_completed,
        SUM(CASE WHEN ws.is_completed = 1 THEN COALESCE(ws.reps,0) ELSE 0 END) AS rep_count_total,
        SUM(CASE WHEN ws.is_completed = 1 THEN COALESCE(ws.weight,0) * COALESCE(ws.reps,0) ELSE 0 END) AS total_weight,
        MAX(CASE WHEN ws.is_completed = 1 THEN ws.weight ELSE NULL END) AS max_weight,
        AVG(CASE WHEN ws.is_completed = 1 THEN ws.rpe ELSE NULL END) AS avg_rpe,

        -- simple e1RM estimate (Epley) on completed sets with reps>0 and weight present
        MAX(
          CASE
            WHEN ws.is_completed = 1 AND ws.weight IS NOT NULL AND ws.reps IS NOT NULL AND ws.reps > 0
            THEN ws.weight * (1.0 + (ws.reps / 30.0))
            ELSE NULL
          END
        ) AS top_set_e1rm
      FROM workout_exercises_local we
      LEFT JOIN workout_sets_local ws ON ws.workout_exercise_id = we.id AND ws.deleted_at IS NULL
      WHERE we.workout_id = ? AND we.deleted_at IS NULL
      GROUP BY we.id
      ORDER BY we.order_index ASC
      `,
      [workoutId]
    );

    for (const m of perEx) {
      await workoutExerciseMetricsLocalRepo.upsert(
        {
          workout_exercise_id: m.workout_exercise_id,
          set_count_total: m.set_count_total ?? 0,
          set_count_completed: m.set_count_completed ?? 0,
          rep_count_total: m.rep_count_total ?? 0,
          total_weight: m.total_weight ?? 0,
          max_weight: m.max_weight ?? null,
          avg_rpe: m.avg_rpe ?? null,
          top_set_e1rm: m.top_set_e1rm ?? null,
        },
        { source: "local" }
      );
    }
  }

  /**
   * Enqueues an outbox job with table_name='workout_save'.
   * This is a "job type", NOT a real table.
   */
  async enqueueWorkoutSaveJob(workoutId: string): Promise<void> {
    const db = await getDb();
    const id = `job_${Date.now()}_${Math.random().toString(16).slice(2)}`;

    await db.runAsync(
      `
      INSERT INTO outbox (id, table_name, record_id, op, payload_json, created_at, retry_count, last_error)
      VALUES (?, ?, ?, ?, ?, (strftime('%Y-%m-%dT%H:%M:%fZ','now')), 0, NULL)
      `,
      [id, "workout_save", workoutId, "upsert", null]
    );
  }
}

export const workoutSaveService = new WorkoutSaveService();
