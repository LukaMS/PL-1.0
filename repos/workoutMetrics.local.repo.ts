// repos/workout_metrics.local.repo.ts
import { getDb } from "@/lib/db";

export type LocalWorkoutMetricsRow = {
  workout_id: string;

  exercise_count: number;
  set_count_total: number;
  set_count_completed: number;
  rep_count_total: number;

  total_weight: number;

  max_weight: number | null;
  avg_rpe: number | null;
  has_notes: 0 | 1;

  total_weight_by_category_json: string | null;
  set_count_by_category_json: string | null;

  created_at: string;
  updated_at: string;

  // local-only
  dirty: 0 | 1;
  last_modified_at: string;
};

export type UpsertWorkoutMetricsInput = Partial<
  Omit<
    LocalWorkoutMetricsRow,
    "dirty" | "last_modified_at" | "created_at" | "updated_at"
  >
> & {
  workout_id: string;
};

type UpsertOptions = { source: "local" } | { source: "remote" };

export class WorkoutMetricsLocalRepo {
  async getByWorkoutId(
    workoutId: string
  ): Promise<LocalWorkoutMetricsRow | null> {
    const db = await getDb();
    return (
      (await db.getFirstAsync<LocalWorkoutMetricsRow>(
        `SELECT * FROM workout_metrics_local WHERE workout_id = ? LIMIT 1`,
        [workoutId]
      )) ?? null
    );
  }

  /**
   * Upserts workout-level metrics. In your model, this is usually called at Save time (source: "local").
   * The remote option exists in case you hydrate metrics down from Supabase later.
   */
  async upsert(
    input: UpsertWorkoutMetricsInput,
    opts: UpsertOptions
  ): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    const dirtyExpr =
      opts.source === "local"
        ? "1"
        : `CASE WHEN workout_metrics_local.dirty = 1 THEN 1 ELSE 0 END`;

    const lastModifiedExpr =
      opts.source === "local"
        ? `?`
        : `CASE WHEN workout_metrics_local.dirty = 1 THEN workout_metrics_local.last_modified_at ELSE ? END`;

    await db.runAsync(
      `
        INSERT INTO workout_metrics_local (
          workout_id,
          exercise_count, set_count_total, set_count_completed, rep_count_total,
          total_weight, max_weight, avg_rpe, has_notes,
          total_weight_by_category_json, set_count_by_category_json,
          created_at, updated_at,
          dirty, last_modified_at
        )
        VALUES (
          ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?,
          (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
          (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
          ${opts.source === "local" ? "1" : "0"},
          ?
        )
        ON CONFLICT(workout_id) DO UPDATE SET
          exercise_count = excluded.exercise_count,
          set_count_total = excluded.set_count_total,
          set_count_completed = excluded.set_count_completed,
          rep_count_total = excluded.rep_count_total,

          total_weight = excluded.total_weight,
          max_weight = excluded.max_weight,
          avg_rpe = excluded.avg_rpe,
          has_notes = excluded.has_notes,

          total_weight_by_category_json = excluded.total_weight_by_category_json,
          set_count_by_category_json = excluded.set_count_by_category_json,

          updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
          dirty = ${dirtyExpr},
          last_modified_at = ${lastModifiedExpr}
      `,
      [
        input.workout_id,

        input.exercise_count ?? 0,
        input.set_count_total ?? 0,
        input.set_count_completed ?? 0,
        input.rep_count_total ?? 0,

        input.total_weight ?? 0,
        input.max_weight ?? null,
        input.avg_rpe ?? null,
        input.has_notes ?? 0,

        input.total_weight_by_category_json ?? null,
        input.set_count_by_category_json ?? null,

        now, // INSERT last_modified_at
        now, // UPDATE last_modified_at (or CASE ELSE ?)
      ]
    );
  }

  async deleteByWorkoutId(workoutId: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `DELETE FROM workout_metrics_local WHERE workout_id = ?`,
      [workoutId]
    );
  }
}

export const workoutMetricsLocalRepo = new WorkoutMetricsLocalRepo();
