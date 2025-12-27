import { getDb } from "@/lib/db";

export type SetType = "working" | "warmup" | "backoff" | "amrap" | "other";
export type WeightUnit = "kg" | "lbs";

export type LocalWorkoutSet = {
  id: string;
  workout_exercise_id: string;

  order_index: number;
  set_type: SetType;
  is_completed: 0 | 1;

  reps: number | null;
  weight: number | null;
  weight_unit: WeightUnit | null;
  rpe: number | null;
  rir: number | null;
  rest_sec: number | null;
  tempo: string | null;
  notes: string | null;

  created_at: string;
  updated_at: string;

  dirty: 0 | 1;
  last_modified_at: string;
  deleted_at: string | null;
  sync_error: string | null;
};

export type UpsertWorkoutSet = Partial<
  Omit<
    LocalWorkoutSet,
    | "dirty"
    | "last_modified_at"
    | "deleted_at"
    | "sync_error"
    | "created_at"
    | "updated_at"
  >
> & {
  /**
   * Patch-upsert:
   * - If row exists: you may pass only the fields you want to change.
   * - If row does NOT exist: you must include workout_exercise_id, order_index, set_type, is_completed.
   */
  id: string;
};

type UpsertOptions = { source: "local" } | { source: "remote" };

export class WorkoutSetLocalRepo {
  async getById(id: string): Promise<LocalWorkoutSet | null> {
    const db = await getDb();
    return (
      (await db.getFirstAsync<LocalWorkoutSet>(
        `SELECT * FROM workout_sets_local WHERE id = ? LIMIT 1`,
        [id]
      )) ?? null
    );
  }

  async upsert(input: UpsertWorkoutSet, opts: UpsertOptions): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    const existing = await this.getById(input.id);
    const merged: any = existing ? { ...existing, ...input } : input;

    if (!existing) {
      const missing: string[] = [];
      if (!merged.workout_exercise_id) missing.push("workout_exercise_id");
      if (typeof merged.order_index !== "number") missing.push("order_index");
      if (!merged.set_type) missing.push("set_type");
      if (typeof merged.is_completed !== "number") missing.push("is_completed");
      if (missing.length) {
        throw new Error(
          `workoutSetLocalRepo.upsert: missing required fields for new row: ${missing.join(
            ", "
          )}`
        );
      }
    }

    const dirtyExpr =
      opts.source === "local"
        ? 1
        : `CASE WHEN workout_sets_local.dirty = 1 THEN 1 ELSE 0 END`;

    const lastModifiedExpr =
      opts.source === "local"
        ? `?`
        : `CASE WHEN workout_sets_local.dirty = 1 THEN workout_sets_local.last_modified_at ELSE ? END`;

    await db.runAsync(
      `
          INSERT INTO workout_sets_local (
              id, workout_exercise_id,
              order_index, set_type, is_completed,
              reps, weight, weight_unit, rpe, rir, rest_sec, tempo, notes,
              created_at, updated_at, 
              dirty, last_modified_at, deleted_at, sync_error
          )
          VALUES (
              ?, ?,
              ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?,
              (strftime('%Y-%m-%dT%H:%M:%fZ','now')), (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
              ${opts.source === "local" ? "1" : "0"}, ?, NULL, NULL
          )
          ON CONFLICT(id) DO UPDATE SET
          workout_exercise_id = excluded.workout_exercise_id,
          order_index = excluded.order_index,
          set_type = excluded.set_type,
          is_completed = excluded.is_completed,
          reps = excluded.reps,
          weight = excluded.weight,
          weight_unit = excluded.weight_unit,
          rpe = excluded.rpe,
          rir = excluded.rir,
          rest_sec = excluded.rest_sec,
          tempo = excluded.tempo,
          notes = excluded.notes,

          updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
          dirty = ${dirtyExpr},
          last_modified_at = ${lastModifiedExpr},
          sync_error = NULL
          `,
      [
        merged.id,
        merged.workout_exercise_id,
        merged.order_index,
        merged.set_type,
        merged.is_completed,
        merged.reps ?? null,
        merged.weight ?? null,
        merged.weight_unit ?? null,
        merged.rpe ?? null,
        merged.rir ?? null,
        merged.rest_sec ?? null,
        merged.tempo ?? null,
        merged.notes ?? null,
        now,
        now,
      ]
    );
  }

  async setSyncError(id: string, message: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE workout_sets_local SET sync_error = ? WHERE id = ?`,
      [message, id]
    );
  }

  async listByWorkoutExerciseId(
    workoutExerciseId: string,
    opts?: { includeDeleted?: boolean }
  ): Promise<LocalWorkoutSet[]> {
    const db = await getDb();
    const includeDeleted = opts?.includeDeleted === true;

    const where = includeDeleted
      ? `workout_exercise_id = ?`
      : `workout_exercise_id = ? AND deleted_at IS NULL`;

    return await db.getAllAsync<LocalWorkoutSet>(
      `
        SELECT *
        FROM workout_sets_local
        WHERE ${where}
        ORDER BY order_index ASC
      `,
      [workoutExerciseId]
    );
  }

  async listByWorkoutExerciseIds(
    workoutExerciseIds: string[],
    opts?: { includeDeleted?: boolean }
  ): Promise<LocalWorkoutSet[]> {
    if (workoutExerciseIds.length === 0) return [];
    const db = await getDb();
    const includeDeleted = opts?.includeDeleted === true;

    const placeholders = workoutExerciseIds.map(() => "?").join(", ");
    const where = includeDeleted
      ? `workout_exercise_id IN (${placeholders})`
      : `workout_exercise_id IN (${placeholders}) AND deleted_at IS NULL`;

    return await db.getAllAsync<LocalWorkoutSet>(
      `
        SELECT *
        FROM workout_sets_local
        WHERE ${where}
        ORDER BY workout_exercise_id ASC, order_index ASC
      `,
      workoutExerciseIds
    );
  }

  async listByWorkoutId(
    workoutId: string,
    opts?: { includeDeleted?: boolean }
  ): Promise<LocalWorkoutSet[]> {
    const db = await getDb();
    const includeDeleted = opts?.includeDeleted === true;

    const where = includeDeleted
      ? `we.workout_id = ?`
      : `we.workout_id = ? AND ws.deleted_at IS NULL AND we.deleted_at IS NULL`;

    return await db.getAllAsync<LocalWorkoutSet>(
      `
        SELECT ws.*
        FROM workout_sets_local ws
        JOIN workout_exercises_local we ON we.id = ws.workout_exercise_id
        WHERE ${where}
        ORDER BY we.order_index ASC, ws.order_index ASC
      `,
      [workoutId]
    );
  }

  async listDirtyByWorkoutId(workoutId: string): Promise<LocalWorkoutSet[]> {
    const db = await getDb();
    return await db.getAllAsync<LocalWorkoutSet>(
      `
        SELECT ws.*
        FROM workout_sets_local ws
        JOIN workout_exercises_local we ON we.id = ws.workout_exercise_id
        WHERE we.workout_id = ?
          AND we.deleted_at IS NULL
          AND ws.deleted_at IS NULL
          AND ws.dirty = 1
        ORDER BY we.order_index ASC, ws.order_index ASC
      `,
      [workoutId]
    );
  }
}

export const workoutSetLocalRepo = new WorkoutSetLocalRepo();
