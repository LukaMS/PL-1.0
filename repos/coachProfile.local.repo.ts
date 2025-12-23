import { getDb } from "@/lib/db";

export type LocalCoachRow = {
  id: string;
  years_coaching: number | null;
  coaching_format: string | null;
  accepting_new: 0 | 1 | null;
  specialties_json: string | null;
  athlete_levels_json: string | null;
  monthly_rate: number | null;
  location: string | null;
  biography: string | null;
  instagram_handle: string | null;
  website: string | null;
  certifications: string | null;
  gender: string | null;

  created_at: string;
  updated_at: string | null;

  // local-only
  dirty: 0 | 1;
  last_modified_at: string;
  deleted_at: string | null;
  sync_error: string | null;
};

type UpsertInput = Partial<
  Omit<LocalCoachRow, "dirty" | "last_modified_at">
> & {
  id: string;
};

type UpsertOptions = { source: "local" } | { source: "remote" };

export class CoachProfileLocalRepo {
  async getById(id: string): Promise<LocalCoachRow | null> {
    const db = await getDb();
    return (
      (await db.getFirstAsync<LocalCoachRow>(
        `SELECT * FROM coach_profiles WHERE id = ? LIMIT 1`,
        [id]
      )) ?? null
    );
  }

  async upsert(input: UpsertInput, opts: UpsertOptions): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    const dirtyExpr =
      opts.source === "local"
        ? 1
        : `CASE WHEN coach_profiles.dirty = 1 THEN 1 ELSE 0 END`;

    const lastModifiedExpr =
      opts.source === "local"
        ? `?`
        : `CASE WHEN coach_profiles.dirty = 1 THEN coach_profiles.last_modified_at ELSE ? END`;

    await db.runAsync(
      `
      INSERT INTO coach_profiles (
        id, years_coaching, coaching_format, accepting_new,
        specialties_json, athlete_levels_json, monthly_rate,
        location, biography, instagram_handle, website, certifications, gender,
        created_at, updated_at,
        dirty, last_modified_at, deleted_at, sync_error
      )
      VALUES (
        ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        COALESCE(?, (strftime('%Y-%m-%dT%H:%M:%fZ','now'))),
        COALESCE(?, (strftime('%Y-%m-%dT%H:%M:%fZ','now'))),
        ${opts.source === "local" ? "1" : "0"},
        ?,
        NULL,
        NULL
      )
      ON CONFLICT(id) DO UPDATE SET
        years_coaching = excluded.years_coaching,
        coaching_format = excluded.coaching_format,
        accepting_new = excluded.accepting_new,
        specialties_json = excluded.specialties_json,
        athlete_levels_json = excluded.athlete_levels_json,
        monthly_rate = excluded.monthly_rate,
        location = excluded.location,
        biography = excluded.biography,
        instagram_handle = excluded.instagram_handle,
        website = excluded.website,
        certifications = excluded.certifications,
        gender = excluded.gender,
        updated_at = COALESCE(excluded.updated_at, coach_profiles.updated_at),

        dirty = ${dirtyExpr},
        last_modified_at = ${lastModifiedExpr},
        sync_error = NULL
      `,
      [
        input.id,
        input.years_coaching ?? null,
        input.coaching_format ?? null,
        input.accepting_new ?? null,
        input.specialties_json ?? null,
        input.athlete_levels_json ?? null,
        input.monthly_rate ?? null,
        input.location ?? null,
        input.biography ?? null,
        input.instagram_handle ?? null,
        input.website ?? null,
        input.certifications ?? null,
        input.gender ?? null,
        input.created_at ?? null,
        input.updated_at ?? now,
        now,
        now,
      ]
    );
  }

  async markClean(id: string) {
    const db = await getDb();
    await db.runAsync(
      `UPDATE coach_profiles SET dirty = 0, sync_error = NULL WHERE id = ?`,
      [id]
    );
  }

  async setSyncError(id: string, message: string) {
    const db = await getDb();
    await db.runAsync(`UPDATE coach_profiles SET sync_error = ? WHERE id = ?`, [
      message,
      id,
    ]);
  }
}

export const coachProfileLocalRepo = new CoachProfileLocalRepo();
