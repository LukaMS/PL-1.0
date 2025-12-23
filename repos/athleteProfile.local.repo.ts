import { getDb } from "@/lib/db";

export type LocalAthleteRow = {
  id: string;
  date_of_birth: string | null;
  gender: string | null;
  height_cm: number | null;
  weight_unit: string | null;
  distance_unit: string | null;
  experience_level: string | null;
  goals_json: string | null;
  federation: string | null;
  country: string | null;
  biography: string | null;
  weight_class: string | null;
  primary_sport: string | null;
  instagram_handle: string | null;

  created_at: string;
  updated_at: string | null;

  // local-only
  dirty: 0 | 1;
  last_modified_at: string;
  deleted_at: string | null;
  sync_error: string | null;
};

type UpsertInput = Partial<Omit<LocalAthleteRow, "dirty" | "last_modified_at">> & {
  id: string;
};

type UpsertOptions = { source: "local" } | { source: "remote" };

export class AthleteProfileLocalRepo {
  async getById(id: string): Promise<LocalAthleteRow | null> {
    const db = await getDb();
    return (await db.getFirstAsync<LocalAthleteRow>(
      `SELECT * FROM athlete_profiles WHERE id = ? LIMIT 1`,
      [id]
    )) ?? null;
  }

  async upsert(input: UpsertInput, opts: UpsertOptions): Promise<void> {
    const db = await getDb();
    const now = new Date().toISOString();

    const dirtyExpr =
      opts.source === "local"
        ? 1
        : `CASE WHEN athlete_profiles.dirty = 1 THEN 1 ELSE 0 END`;

    const lastModifiedExpr =
      opts.source === "local"
        ? `?`
        : `CASE WHEN athlete_profiles.dirty = 1 THEN athlete_profiles.last_modified_at ELSE ? END`;

    await db.runAsync(
      `
      INSERT INTO athlete_profiles (
        id, date_of_birth, gender, height_cm, weight_unit, distance_unit,
        experience_level, goals_json, federation, country, biography,
        weight_class, primary_sport, instagram_handle,
        created_at, updated_at,
        dirty, last_modified_at, deleted_at, sync_error
      )
      VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        COALESCE(?, (strftime('%Y-%m-%dT%H:%M:%fZ','now'))),
        COALESCE(?, (strftime('%Y-%m-%dT%H:%M:%fZ','now'))),
        ${opts.source === "local" ? "1" : "0"},
        ?,
        NULL,
        NULL
      )
      ON CONFLICT(id) DO UPDATE SET
        date_of_birth = excluded.date_of_birth,
        gender = excluded.gender,
        height_cm = excluded.height_cm,
        weight_unit = excluded.weight_unit,
        distance_unit = excluded.distance_unit,
        experience_level = excluded.experience_level,
        goals_json = excluded.goals_json,
        federation = excluded.federation,
        country = excluded.country,
        biography = excluded.biography,
        weight_class = excluded.weight_class,
        primary_sport = excluded.primary_sport,
        instagram_handle = excluded.instagram_handle,
        updated_at = COALESCE(excluded.updated_at, athlete_profiles.updated_at),

        dirty = ${dirtyExpr},
        last_modified_at = ${lastModifiedExpr},
        sync_error = NULL
      `,
      [
        input.id,
        input.date_of_birth ?? null,
        input.gender ?? null,
        input.height_cm ?? null,
        input.weight_unit ?? null,
        input.distance_unit ?? null,
        input.experience_level ?? null,
        input.goals_json ?? null,
        input.federation ?? null,
        input.country ?? null,
        input.biography ?? null,
        input.weight_class ?? null,
        input.primary_sport ?? null,
        input.instagram_handle ?? null,
        input.created_at ?? null,
        input.updated_at ?? now, // local rows benefit from an updated_at even if server table doesn't
        now,
        now,
      ]
    );
  }

  async markClean(id: string) {
    const db = await getDb();
    await db.runAsync(
      `UPDATE athlete_profiles SET dirty = 0, sync_error = NULL WHERE id = ?`,
      [id]
    );
  }

  async setSyncError(id: string, message: string) {
    const db = await getDb();
    await db.runAsync(
      `UPDATE athlete_profiles SET sync_error = ? WHERE id = ?`,
      [message, id]
    );
  }
}

export const athleteProfileLocalRepo = new AthleteProfileLocalRepo();
