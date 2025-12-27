// repos/workout_exercise_metrics.local.repo.ts
import { getDb } from "@/lib/db";

export type LocalWorkoutExerciseMetricsRow = {
  workout_exercise_id: string;

  set_count_total: number;
  set_count_completed: number;
  rep_count_total: number;

  total_weight: number;
  max_weight: number | null;
  avg_rpe: number | null;

  top_set_e1rm: number | null;

  created_at: string;
  updated_at: string;

  // local-only
  dirty: 0 | 1;
  last_modified_at: string;
};

export type UpsertWorkoutExerciseMetricsInput = Partial<
  Omit<
    LocalWorkoutExerciseMetricsRow,
    "dirty" | "last_modified_at" | "created_at" | "updated_at"
  >
> & {
  workout_exercise_id: string;
};

type UpsertOptions = { source: "local" } | { source: "remote" };

export class WorkoutExerciseMetricsLocalRepo {
  async getByWorkoutExerciseId(
    workoutExerciseId: string
  ): Promise<LocalWorkoutExerciseMetricsRow | null> {
    const db = await getDb();
    return (
      (await db.getFirstAsync<LocalWorkoutExerciseMetricsRow>(
        `SELECT * FROM workout_exercise_metrics_local WHERE workout_exercise_id = ? LIMIT 1`,
        [workoutExerciseId]
      )) ?? null
    );
  }

  async listByWorkoutId(
    workoutId: string
  ): Promise<LocalWorkoutExerciseMetricsRow[]> {
    const db = await getDb();
    // join to filter by workout, since metrics table keys on workout_exercise_id
    return await db.getAllAsync<LocalWorkoutExerciseMetricsRow>(
      `
        SELECT m.*
        FROM workout_exercise_metrics_local m
        JOIN workout_exercises_local we ON we.id = m.workout_exercise_id
        WHERE we.workout_id = ?
        ORDER BY we.order_index ASC
      `,
      [workoutId]
    );
  }

  /**
   * Upserts exercise-instance metrics. In your model, this is usually called at Save time (source: "local").
   */
  async upsert(
    input: UpsertWorkoutExerciseMetricsInput,
    opts: UpsertOptions
  ): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    const dirtyExpr =
      opts.source === "local"
        ? "1"
        : `CASE WHEN workout_exercise_metrics_local.dirty = 1 THEN 1 ELSE 0 END`;

    const lastModifiedExpr =
      opts.source === "local"
        ? `?`
        : `CASE WHEN workout_exercise_metrics_local.dirty = 1 THEN workout_exercise_metrics_local.last_modified_at ELSE ? END`;

    await db.runAsync(
      `
        INSERT INTO workout_exercise_metrics_local (
          workout_exercise_id,
          set_count_total, set_count_completed, rep_count_total,
          total_weight, max_weight, avg_rpe, top_set_e1rm,
          created_at, updated_at,
          dirty, last_modified_at
        )
        VALUES (
          ?,
          ?, ?, ?,
          ?, ?, ?, ?,
          (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
          (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
          ${opts.source === "local" ? "1" : "0"},
          ?
        )
        ON CONFLICT(workout_exercise_id) DO UPDATE SET
          set_count_total = excluded.set_count_total,
          set_count_completed = excluded.set_count_completed,
          rep_count_total = excluded.rep_count_total,

          total_weight = excluded.total_weight,
          max_weight = excluded.max_weight,
          avg_rpe = excluded.avg_rpe,
          top_set_e1rm = excluded.top_set_e1rm,

          updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
          dirty = ${dirtyExpr},
          last_modified_at = ${lastModifiedExpr}
      `,
      [
        input.workout_exercise_id,

        input.set_count_total ?? 0,
        input.set_count_completed ?? 0,
        input.rep_count_total ?? 0,

        input.total_weight ?? 0,
        input.max_weight ?? null,
        input.avg_rpe ?? null,
        input.top_set_e1rm ?? null,

        now, // INSERT last_modified_at
        now, // UPDATE last_modified_at (or CASE ELSE ?)
      ]
    );
  }

  async deleteByWorkoutExerciseId(workoutExerciseId: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `DELETE FROM workout_exercise_metrics_local WHERE workout_exercise_id = ?`,
      [workoutExerciseId]
    );
  }

  async deleteByWorkoutId(workoutId: string): Promise<void> {
    const db = await getDb();
    // delete metrics rows for all exercise instances within a workout
    await db.runAsync(
      `
        DELETE FROM workout_exercise_metrics_local
        WHERE workout_exercise_id IN (
          SELECT id FROM workout_exercises_local WHERE workout_id = ?
        )
      `,
      [workoutId]
    );
  }
}

export const workoutExerciseMetricsLocalRepo =
  new WorkoutExerciseMetricsLocalRepo();
