import { getDb } from "@/lib/db";
import { LocalWorkoutExercise } from "./workoutExercises.local.repo";
import { LocalWorkoutMetricsRow } from "./workoutMetrics.local.repo";
import { LocalWorkoutSet } from "./workoutSets.local.repo";

export type LocalWorkoutLogStatus =
  | "draft"
  | "in_progress"
  | "completed"
  | "cancelled";

export type LocalWorkoutRow = {
  id: string;
  athlete_id: string;
  status: LocalWorkoutLogStatus;
  title_snapshot: string;
  template_id: string | null;
  started_at: string;
  ended_at: string | null;
  duration_sec: number | null;
  notes: string | null;

  created_at: string;
  updated_at: string;

  dirty: 0 | 1;
  last_modified_at: string;
  last_synced_at: string | null;
  deleted_at: string | null;
  sync_error: string | null;
};

export type WorkoutDetailsRaw = {
  workout: LocalWorkoutRow;
  metrics: LocalWorkoutMetricsRow | null;
  exercises: LocalWorkoutExercise[];
  sets: LocalWorkoutSet[];
};

export type UpsertWorkoutInput = Partial<
  Omit<
    LocalWorkoutRow,
    | "dirty"
    | "last_modified_at"
    | "last_synced_at"
    | "deleted_at"
    | "sync_error"
    | "created_at"
    | "updated_at"
  >
> & {
  /**
   * Patch-upsert:
   * - If row exists: you may pass only the fields you want to change.
   * - If row does NOT exist: you must include athlete_id, status, title_snapshot, started_at.
   */
  id: string;
};

type UpsertOptions = { source: "local" } | { source: "remote" };

export class WorkoutLocalRepo {
  async getById(id: string): Promise<LocalWorkoutRow | null> {
    const db = await getDb();
    return (
      (await db.getFirstAsync<LocalWorkoutRow>(
        `SELECT * FROM workouts_local WHERE id = ? LIMIT 1`,
        [id]
      )) ?? null
    );
  }

  async upsert(input: UpsertWorkoutInput, opts: UpsertOptions): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    // PATCH-SAFE: merge with existing row so NOT NULL columns are never overwritten with NULL/undefined
    const existing = await this.getById(input.id);
    const merged: any = existing ? { ...existing, ...input } : input;

    if (!existing) {
      const missing: string[] = [];
      if (!merged.athlete_id) missing.push("athlete_id");
      if (!merged.status) missing.push("status");
      if (!merged.title_snapshot) missing.push("title_snapshot");
      if (!merged.started_at) missing.push("started_at");
      if (missing.length) {
        throw new Error(
          `workoutLocalRepo.upsert: missing required fields for new row: ${missing.join(
            ", "
          )}`
        );
      }
    }

    const dirtyExpr =
      opts.source === "local"
        ? 1
        : `CASE WHEN workouts_local.dirty = 1 THEN 1 ELSE 0 END`;

    const lastModifiedExpr =
      opts.source === "local"
        ? `?`
        : `CASE WHEN workouts_local.dirty = 1 THEN workouts_local.last_modified_at ELSE ? END`;

    await db.runAsync(
      `
        INSERT INTO workouts_local (
            id, athlete_id, status, title_snapshot, template_id, notes, started_at, ended_at, duration_sec,
            created_at, updated_at, 
            dirty, last_modified_at, last_synced_at, deleted_at, sync_error
        )
        VALUES (
            ?, ?, ?, ?, ?, ?, ?, ?, ?,
            (strftime('%Y-%m-%dT%H:%M:%fZ','now')), (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
            ${opts.source === "local" ? "1" : "0"}, ?, NULL, NULL, NULL
        )
        ON CONFLICT(id) DO UPDATE SET
        athlete_id = excluded.athlete_id,
        status = excluded.status,
        title_snapshot = excluded.title_snapshot,
        template_id = excluded.template_id,
        started_at = excluded.started_at,
        ended_at = excluded.ended_at,
        duration_sec = excluded.duration_sec,
        notes = excluded.notes,

        updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        dirty = ${dirtyExpr},
        last_modified_at = ${lastModifiedExpr},
        sync_error = NULL
        `,
      [
        merged.id,
        merged.athlete_id,
        merged.status,
        merged.title_snapshot,
        merged.template_id ?? null,
        merged.notes ?? null,
        merged.started_at,
        merged.ended_at ?? null,
        merged.duration_sec ?? null,
        now,
        now,
      ]
    );
  }

  async markClean(id: string): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE workouts_local SET dirty = 0, sync_error = NULL, last_synced_at = ? WHERE id = ?`,
      [now, id]
    );
  }

  async setSyncError(id: string, message: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(`UPDATE workouts_local SET sync_error = ? WHERE id = ?`, [
      message,
      id,
    ]);
  }

  async getRawByWorkoutId(
    workoutId: string
  ): Promise<WorkoutDetailsRaw | null> {
    const db = await getDb();

    const workout =
      (await db.getFirstAsync<LocalWorkoutRow>(
        `SELECT * FROM workouts_local WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
        [workoutId]
      )) ?? null;

    if (!workout) return null;

    const metrics =
      (await db.getFirstAsync<LocalWorkoutMetricsRow>(
        `SELECT * FROM workout_metrics_local WHERE workout_id = ? LIMIT 1`,
        [workoutId]
      )) ?? null;

    const exercises = await db.getAllAsync<LocalWorkoutExercise>(
      `
      SELECT *
      FROM workout_exercises_local
      WHERE workout_id = ?
        AND deleted_at IS NULL
      ORDER BY order_index ASC;
      `,
      [workoutId]
    );

    // Get all sets for workout via join (no IN (...) building)
    const sets = await db.getAllAsync<LocalWorkoutSet>(
      `
      SELECT s.*
      FROM workout_sets_local s
      JOIN workout_exercises_local e ON e.id = s.workout_exercise_id
      WHERE e.workout_id = ?
        AND e.deleted_at IS NULL
        AND s.deleted_at IS NULL
      ORDER BY e.order_index ASC, s.order_index ASC;
      `,
      [workoutId]
    );

    return { workout, metrics, exercises, sets };
  }
}

export const workoutLocalRepo = new WorkoutLocalRepo();
