import { getDb } from "@/lib/db";

export type ExerciseCatalogSource = "global" | "user";

export type LocalExerciseRow = {
  source: ExerciseCatalogSource;
  id: string;
  user_id: string | null;
  name: string;
  name_lc: string;
  category: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;

  dirty: 0 | 1;
  last_modified_at: string;
  deleted_at: string | null;
  sync_error: string | null;
};

export type UpsertExerciseInput = Partial<
  Omit<
    LocalExerciseRow,
    | "dirty"
    | "last_modified_at"
    | "deleted_at"
    | "sync_error"
    | "created_at"
    | "updated_at"
  >
> & {
  source: ExerciseCatalogSource;
  id: string;
  name: string;
  name_lc?: string;
};

type UpsertOptions = { source: "local" } | { source: "remote" };

export class ExerciseCatalogLocalRepo {
  async upsert(input: UpsertExerciseInput, opts: UpsertOptions): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    const dirtyExpr =
      opts.source === "local"
        ? 1
        : `CASE WHEN exercise_catalog.dirty = 1 THEN 1 ELSE 0 END`;

    const lastModifiedExpr =
      opts.source === "local"
        ? `?`
        : `CASE WHEN exercise_catalog.dirty = 1 THEN exercise_catalog.last_modified_at ELSE ? END`;

    const nameLc = (input.name_lc ?? input.name).toLowerCase();

    await db.runAsync(
      `
      INSERT INTO exercise_catalog (
        source, id, user_id, name, name_lc, category, description,
        created_at, updated_at,
        dirty, last_modified_at, deleted_at, sync_error
      )
      VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        ${opts.source === "local" ? "1" : "0"},
        ?,
        NULL,
        NULL
      )
      ON CONFLICT(source, id) DO UPDATE SET
        user_id = excluded.user_id,
        name = excluded.name,
        name_lc = excluded.name_lc,
        category = excluded.category,
        description = excluded.description,
        updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        dirty = ${dirtyExpr},
        last_modified_at = ${lastModifiedExpr},
        sync_error = NULL
      `,
      [
        input.source,
        input.id,
        input.user_id ?? null,
        input.name,
        nameLc,
        input.category ?? null,
        input.description ?? null,
        now,
        now,
      ]
    );
  }

  async markClean(ref: {
    source: ExerciseCatalogSource;
    id: string;
  }): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE exercise_catalog SET dirty = 0, sync_error = NULL WHERE source = ? AND id = ?`,
      [ref.source, ref.id]
    );
  }

  async setSyncError(
    ref: { source: ExerciseCatalogSource; id: string },
    message: string
  ): Promise<void> {
    const db = await getDb();
    await db.runAsync(
      `UPDATE exercise_catalog SET sync_error = ? WHERE source = ? AND id = ?`,
      [message, ref.source, ref.id]
    );
  }
  // inside ExerciseCatalogLocalRepo

  async countAll(): Promise<number> {
    const db = await getDb();
    const row = await db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) as c FROM exercise_catalog WHERE deleted_at IS NULL`
    );
    return row?.c ?? 0;
  }

  async search(opts: {
    query?: string;
    category?: string | null;
    limit?: number;
  }): Promise<LocalExerciseRow[]> {
    const db = await getDb();
    const q = (opts.query ?? "").trim().toLowerCase();
    const limit = opts.limit ?? 50;

    const where: string[] = [`deleted_at IS NULL`];
    const args: any[] = [];

    if (q.length > 0) {
      where.push(`name_lc LIKE ?`);
      args.push(`%${q}%`);
    }

    if (opts.category && opts.category.trim().length > 0) {
      where.push(`LOWER(COALESCE(category,'')) = ?`);
      args.push(opts.category.trim().toLowerCase());
    }

    return await db.getAllAsync<LocalExerciseRow>(
      `
    SELECT * FROM exercise_catalog
    WHERE ${where.join(" AND ")}
    ORDER BY
      CASE WHEN source='user' THEN 0 ELSE 1 END,
      name_lc ASC
    LIMIT ?
    `,
      [...args, limit]
    );
  }
}

export const exerciseCatalogLocalRepo = new ExerciseCatalogLocalRepo();
