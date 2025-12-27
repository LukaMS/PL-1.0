import { getDb } from "@/lib/db";

export type ExerciseSource = "global" | "user";

export type LocalWorkoutExercise = {
  id: string;
  workout_id: string;
  exercise_source: ExerciseSource | null;
  exercise_id: string | null;

  name_snapshot: string;
  category_snapshot: string | null;
  equipment_snapshot: string | null;
  variation_snapshot: string | null;
  notes: string | null;

  order_index: number;

  created_at: string;
  updated_at: string;

  dirty: 0 | 1;
  last_modified_at: string;
  deleted_at: string | null;
  sync_error: string | null;
};

export type UpsertWorkoutExercise = Partial<
  Omit<
    LocalWorkoutExercise,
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
   * - If row does NOT exist: you must include workout_id, name_snapshot, order_index.
   */
  id: string;
};

type UpsertOptions = { source: "local" } | { source: "remote" };

export class WorkoutExerciseLocalRepo {
  async getById(id: string): Promise<LocalWorkoutExercise | null> {
    const db = await getDb();
    return (
      (await db.getFirstAsync<LocalWorkoutExercise>(
        `SELECT * FROM workout_exercises_local WHERE id = ? LIMIT 1`,
        [id]
      )) ?? null
    );
  }

  async upsert(
    input: UpsertWorkoutExercise,
    opts: UpsertOptions
  ): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    const existing = await this.getById(input.id);
    const merged: any = existing ? { ...existing, ...input } : input;

    if (!existing) {
      const missing: string[] = [];
      if (!merged.workout_id) missing.push("workout_id");
      if (!merged.name_snapshot) missing.push("name_snapshot");
      if (typeof merged.order_index !== "number") missing.push("order_index");
      if (missing.length) {
        throw new Error(
          `workoutExerciseLocalRepo.upsert: missing required fields for new row: ${missing.join(
            ", "
          )}`
        );
      }
    }

    const dirtyExpr =
      opts.source === "local"
        ? 1
        : `CASE WHEN workout_exercises_local.dirty = 1 THEN 1 ELSE 0 END`;

    const lastModifiedExpr =
      opts.source === "local"
        ? `?`
        : `CASE WHEN workout_exercises_local.dirty = 1 THEN workout_exercises_local.last_modified_at ELSE ? END`;

    await db.runAsync(
      `
          INSERT INTO workout_exercises_local (
              id, workout_id, exercise_source, exercise_id, 
              name_snapshot, category_snapshot, equipment_snapshot, variation_snapshot, notes,
              order_index,
              created_at, updated_at, 
              dirty, last_modified_at, deleted_at, sync_error
          )
          VALUES (
              ?, ?, ?, ?,
              ?, ?, ?, ?, ?,
              ?,
              (strftime('%Y-%m-%dT%H:%M:%fZ','now')), (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
              ${opts.source === "local" ? "1" : "0"}, ?, NULL, NULL
          )
          ON CONFLICT(id) DO UPDATE SET
          workout_id = excluded.workout_id,
          exercise_source = excluded.exercise_source,
          exercise_id = excluded.exercise_id,
          name_snapshot = excluded.name_snapshot,
          category_snapshot = excluded.category_snapshot,
          equipment_snapshot = excluded.equipment_snapshot,
          variation_snapshot = excluded.variation_snapshot,
          notes = excluded.notes,
  
          order_index = excluded.order_index,

          updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
          dirty = ${dirtyExpr},
          last_modified_at = ${lastModifiedExpr},
          sync_error = NULL
          `,
      [
        merged.id,
        merged.workout_id,
        merged.exercise_source ?? null,
        merged.exercise_id ?? null,
        merged.name_snapshot,
        merged.category_snapshot ?? null,
        merged.equipment_snapshot ?? null,
        merged.variation_snapshot ?? null,
        merged.notes ?? null,
        merged.order_index,
        now,
        now,
      ]
    );
  }

  async setSyncError(id: string, message: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE workout_exercises_local SET sync_error = ? WHERE id = ?`,
      [message, id]
    );
  }

  async listByWorkoutId(
    workoutId: string,
    opts?: { includeDeleted?: boolean }
  ): Promise<LocalWorkoutExercise[]> {
    const db = await getDb();
    const includeDeleted = opts?.includeDeleted === true;

    const where = includeDeleted
      ? `workout_id = ?`
      : `workout_id = ? AND deleted_at IS NULL`;

    return await db.getAllAsync<LocalWorkoutExercise>(
      `
        SELECT *
        FROM workout_exercises_local
        WHERE ${where}
        ORDER BY order_index ASC
      `,
      [workoutId]
    );
  }

  async listByIds(
    ids: string[],
    opts?: { includeDeleted?: boolean }
  ): Promise<LocalWorkoutExercise[]> {
    if (ids.length === 0) return [];
    const db = await getDb();
    const includeDeleted = opts?.includeDeleted === true;

    const placeholders = ids.map(() => "?").join(", ");
    const where = includeDeleted
      ? `id IN (${placeholders})`
      : `id IN (${placeholders}) AND deleted_at IS NULL`;

    return await db.getAllAsync<LocalWorkoutExercise>(
      `
        SELECT *
        FROM workout_exercises_local
        WHERE ${where}
        ORDER BY workout_id ASC, order_index ASC
      `,
      ids
    );
  }

  async listDirtyByWorkoutId(
    workoutId: string
  ): Promise<LocalWorkoutExercise[]> {
    const db = await getDb();
    return await db.getAllAsync<LocalWorkoutExercise>(
      `
        SELECT *
        FROM workout_exercises_local
        WHERE workout_id = ? AND deleted_at IS NULL AND dirty = 1
        ORDER BY order_index ASC
      `,
      [workoutId]
    );
  }
}

export const workoutExerciseLocalRepo = new WorkoutExerciseLocalRepo();
