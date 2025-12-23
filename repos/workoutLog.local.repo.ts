import { getDb } from "@/lib/db";

export type LocalWorkoutLogStatus =
  | "draft"
  | "in_progress"
  | "completed"
  | "cancelled";

export type LocalWorkoutLogRow = {
  id: string;
  athlete_id: string;
  status: LocalWorkoutLogStatus;
  title_snapshot: string;
  template_id: string | null;
  started_at: string;
  ended_at: string | null;
  duration_sec: number | null;
  payload_json: string;

  exercise_count: number;
  set_count_total: number;
  set_count_completed: number;
  rep_count_total: number;
  total_volume: number;
  max_weight: number | null;
  avg_rpe: number | null;
  volume_by_category_json: string | null;
  sets_by_category_json: string | null;
  has_notes: 0 | 1;

  created_at: string;
  updated_at: string;

  dirty: 0 | 1;
  last_modified_at: string;
  last_synced_at: string | null;
  deleted_at: string | null;
  sync_error: string | null;
};

export type UpsertWorkoutLogInput = Partial<
  Omit<
    LocalWorkoutLogRow,
    | "dirty"
    | "last_modified_at"
    | "last_synced_at"
    | "deleted_at"
    | "sync_error"
    | "created_at"
    | "updated_at"
  >
> & {
  id: string;
  athlete_id: string;
  status: LocalWorkoutLogStatus;
  title_snapshot: string;
  started_at: string;
  payload_json: string;
};

type UpsertOptions = { source: "local" } | { source: "remote" };

export class WorkoutLogLocalRepo {
  async getById(id: string): Promise<LocalWorkoutLogRow | null> {
    const db = await getDb();
    return (
      (await db.getFirstAsync<LocalWorkoutLogRow>(
        `SELECT * FROM workout_logs_local WHERE id = ? LIMIT 1`,
        [id]
      )) ?? null
    );
  }

  async upsert(
    input: UpsertWorkoutLogInput,
    opts: UpsertOptions
  ): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    const dirtyExpr =
      opts.source === "local"
        ? 1
        : `CASE WHEN workout_logs_local.dirty = 1 THEN 1 ELSE 0 END`;

    const lastModifiedExpr =
      opts.source === "local"
        ? `?`
        : `CASE WHEN workout_logs_local.dirty = 1 THEN workout_logs_local.last_modified_at ELSE ? END`;

    await db.runAsync(
      `
      INSERT INTO workout_logs_local (
        id, athlete_id, status, title_snapshot, template_id,
        started_at, ended_at, duration_sec,
        payload_json,
        exercise_count, set_count_total, set_count_completed, rep_count_total,
        total_volume, max_weight, avg_rpe,
        volume_by_category_json, sets_by_category_json, has_notes,
        created_at, updated_at,
        dirty, last_modified_at, last_synced_at, deleted_at, sync_error
      )
      VALUES (
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?,
        COALESCE(?, 0), COALESCE(?, 0), COALESCE(?, 0), COALESCE(?, 0),
        COALESCE(?, 0), ?, ?,
        ?, ?, COALESCE(?, 0),
        (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        ${opts.source === "local" ? "1" : "0"},
        ?,
        NULL,
        NULL,
        NULL
      )
      ON CONFLICT(id) DO UPDATE SET
        athlete_id = excluded.athlete_id,
        status = excluded.status,
        title_snapshot = excluded.title_snapshot,
        template_id = excluded.template_id,
        started_at = excluded.started_at,
        ended_at = excluded.ended_at,
        duration_sec = excluded.duration_sec,
        payload_json = excluded.payload_json,

        exercise_count = excluded.exercise_count,
        set_count_total = excluded.set_count_total,
        set_count_completed = excluded.set_count_completed,
        rep_count_total = excluded.rep_count_total,
        total_volume = excluded.total_volume,
        max_weight = excluded.max_weight,
        avg_rpe = excluded.avg_rpe,
        volume_by_category_json = excluded.volume_by_category_json,
        sets_by_category_json = excluded.sets_by_category_json,
        has_notes = excluded.has_notes,

        updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        dirty = ${dirtyExpr},
        last_modified_at = ${lastModifiedExpr},
        sync_error = NULL
      `,
      [
        input.id,
        input.athlete_id,
        input.status,
        input.title_snapshot,
        input.template_id ?? null,
        input.started_at,
        input.ended_at ?? null,
        input.duration_sec ?? null,
        input.payload_json,
        input.exercise_count ?? 0,
        input.set_count_total ?? 0,
        input.set_count_completed ?? 0,
        input.rep_count_total ?? 0,
        input.total_volume ?? 0,
        input.max_weight ?? null,
        input.avg_rpe ?? null,
        input.volume_by_category_json ?? null,
        input.sets_by_category_json ?? null,
        (input.has_notes ?? 0) as any,
        now,
        now,
      ]
    );
  }

  async markClean(id: string): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `UPDATE workout_logs_local SET dirty = 0, sync_error = NULL, last_synced_at = ? WHERE id = ?`,
      [now, id]
    );
  }

  async setSyncError(id: string, message: string): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE workout_logs_local SET sync_error = ? WHERE id = ?`,
      [message, id]
    );
  }
}

export const workoutLogLocalRepo = new WorkoutLogLocalRepo();
