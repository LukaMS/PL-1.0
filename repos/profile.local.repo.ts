import { getDb } from "@/lib/db";

export type LocalUserRole = "athlete" | "coach";

export type LocalProfileRow = {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: LocalUserRole;
    is_active: 0 | 1;
    avatar_url: string | null;
    last_seen_at: string | null;
    created_at: string;
    updated_at: string;

    // local-only
    dirty: 0 | 1;
    last_modified_at: string;
    deleted_at: string | null;
    sync_error: string | null;
};

type UpsertProfileInput = Partial<Omit<LocalProfileRow, "dirty" | "last_modified_at">> & {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: LocalUserRole;
};

type UpsertOptions =
    | { source: "local" }   // user edited locally -> mark dirty
    | { source: "remote" }; // server refresh -> mark clean (unless already dirty)

export class ProfileLocalRepo {
    async getById(id: string): Promise<LocalProfileRow | null> {
        const db = await getDb();
        const row = await db.getFirstAsync<LocalProfileRow>(
            `SELECT * FROM profiles WHERE id = ? LIMIT 1`,
            [id]
        );
        return row ?? null;
    }

    async upsert(input: UpsertProfileInput, opts: UpsertOptions): Promise<void> {
        const db = await getDb();
        const now = new Date().toISOString();

        // If the row is already dirty, we generally don't want a remote refresh overwriting it.
        // So: remote upsert keeps dirty=1 if it was dirty already; otherwise sets dirty=0.
        const dirtyExpr =
            opts.source === "local"
                ? 1
                : `CASE WHEN profiles.dirty = 1 THEN 1 ELSE 0 END`;

        const lastModifiedExpr =
            opts.source === "local"
                ? `?`
                : `CASE WHEN profiles.dirty = 1 THEN profiles.last_modified_at ELSE ? END`;

        // NOTE: SQLite "excluded" works in ON CONFLICT DO UPDATE.
        await db.runAsync(
            `
      INSERT INTO profiles (
        id, first_name, last_name, email, role,
        is_active, avatar_url, last_seen_at,
        created_at, updated_at,
        dirty, last_modified_at, deleted_at, sync_error
      )
      VALUES (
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
        first_name = excluded.first_name,
        last_name  = excluded.last_name,
        email      = excluded.email,
        role       = excluded.role,
        is_active  = COALESCE(excluded.is_active, profiles.is_active),
        avatar_url = excluded.avatar_url,
        last_seen_at = excluded.last_seen_at,
        updated_at = COALESCE(excluded.updated_at, profiles.updated_at),

        dirty = ${dirtyExpr},
        last_modified_at = ${lastModifiedExpr},
        sync_error = NULL
      `,
            [
                input.id,
                input.first_name,
                input.last_name,
                input.email,
                input.role,
                input.is_active ?? 1,
                input.avatar_url ?? null,
                input.last_seen_at ?? null,
                input.created_at ?? null,
                input.updated_at ?? null,
                now, // excluded.last_modified_at initial insert
                now, // for local OR remote (computed) update
            ]
        );
    }

    async markClean(id: string): Promise<void> {
        const db = await getDb();
        await db.runAsync(
            `UPDATE profiles SET dirty = 0, sync_error = NULL WHERE id = ?`,
            [id]
        );
    }

    async setSyncError(id: string, message: string): Promise<void> {
        const db = await getDb();
        await db.runAsync(
            `UPDATE profiles SET sync_error = ? WHERE id = ?`,
            [message, id]
        );
    }

    async getAll(): Promise<LocalProfileRow[]> {
        const db = await getDb();
        return await db.getAllAsync<LocalProfileRow>(`SELECT * FROM profiles ORDER BY created_at DESC`);
    }

    async printAll(label = "profiles") {
        const rows = await this.getAll();
        console.log(`\n🧠 SQLite dump: ${label} (${rows.length})`);
        console.log(rows);
    }

}

export const profileLocalRepo = new ProfileLocalRepo();
