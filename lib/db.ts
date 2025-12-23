import * as SQLite from "expo-sqlite";
import "react-native-url-polyfill/auto";

let _db: SQLite.SQLiteDatabase | null = null;

export async function getDb() {
  if (_db) return _db;

  const db = await SQLite.openDatabaseAsync("ironlog.db");
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
  `);

  await migrate(db);

  _db = db;
  return db;
}

async function migrate(db: SQLite.SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version;"
  );
  let version = row?.user_version ?? 0;

  if (version < 1) {
    await db.execAsync("BEGIN;");
    try {
      await db.execAsync(createV1SchemaSql);

      // set schema version
      await db.execAsync("PRAGMA user_version = 1;");
      await db.execAsync("COMMIT;");
      version = 1;
    } catch (e) {
      await db.execAsync("ROLLBACK;");
      throw e;
    }
  }

  if (version < 2) {
    await db.execAsync("BEGIN;");
    try {
      await db.execAsync(createV2SchemaSql);
      await db.execAsync("PRAGMA user_version = 2;");
      await db.execAsync("COMMIT;");
      version = 2;
    } catch (e) {
      await db.execAsync("ROLLBACK;");
      throw e;
    }
  }
}

const createV1SchemaSql = `
-- Profiles (mirrors public.profiles)
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,                -- user_role enum -> TEXT
  is_active INTEGER DEFAULT 1,
  avatar_url TEXT,
  last_seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  -- local-only
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  sync_error TEXT
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_dirty ON profiles(dirty);

-- Athlete profiles (mirrors public.athlete_profiles)
CREATE TABLE IF NOT EXISTS athlete_profiles (
  id TEXT PRIMARY KEY,
  date_of_birth TEXT,
  gender TEXT,
  height_cm REAL,
  weight_unit TEXT,
  distance_unit TEXT,
  experience_level TEXT,
  goals_json TEXT,                   -- text[] -> JSON string
  federation TEXT,
  country TEXT,
  biography TEXT,
  weight_class TEXT,
  primary_sport TEXT,
  instagram_handle TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  -- local-only
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), -- helpful for sync even if server table doesn't
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  sync_error TEXT,

  FOREIGN KEY (id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_athlete_dirty ON athlete_profiles(dirty);

-- Coach profiles (mirrors public.coach_profiles)
CREATE TABLE IF NOT EXISTS coach_profiles (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  years_coaching INTEGER,
  biography TEXT,
  specialties_json TEXT,            -- coach_speciality[] -> JSON string
  coaching_format TEXT,             -- enum -> TEXT
  accepting_new INTEGER,
  athlete_levels_json TEXT,         -- experience_level[] -> JSON string
  location TEXT,
  instagram_handle TEXT,
  monthly_rate REAL,
  website TEXT,
  certifications TEXT,
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  gender TEXT,

  -- local-only
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  sync_error TEXT,

  FOREIGN KEY (id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_coach_dirty ON coach_profiles(dirty);

-- Outbox queue for offline changes
CREATE TABLE IF NOT EXISTS outbox (
  id TEXT PRIMARY KEY,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  op TEXT NOT NULL,                 -- 'upsert' | 'delete'
  payload_json TEXT,                -- JSON string
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);

CREATE INDEX IF NOT EXISTS idx_outbox_created ON outbox(created_at);

-- Sync state
CREATE TABLE IF NOT EXISTS sync_state (
  table_name TEXT PRIMARY KEY,
  last_synced_at TEXT NOT NULL
);
`;

const createV2SchemaSql = `
-- Workout logs (one row per session)
CREATE TABLE IF NOT EXISTS workout_logs_local (
  id TEXT PRIMARY KEY,
  athlete_id TEXT NOT NULL,
  status TEXT NOT NULL,                 -- draft | in_progress | completed | cancelled
  title_snapshot TEXT NOT NULL,
  template_id TEXT,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  duration_sec INTEGER,
  payload_json TEXT NOT NULL,

  -- finish-time analytics columns
  exercise_count INTEGER NOT NULL DEFAULT 0,
  set_count_total INTEGER NOT NULL DEFAULT 0,
  set_count_completed INTEGER NOT NULL DEFAULT 0,
  rep_count_total INTEGER NOT NULL DEFAULT 0,
  total_volume REAL NOT NULL DEFAULT 0,
  max_weight REAL,
  avg_rpe REAL,
  volume_by_category_json TEXT,
  sets_by_category_json TEXT,
  has_notes INTEGER NOT NULL DEFAULT 0,

  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  -- local-only
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_synced_at TEXT,
  deleted_at TEXT,
  sync_error TEXT
);

CREATE INDEX IF NOT EXISTS idx_workout_logs_athlete_ended
  ON workout_logs_local(athlete_id, ended_at DESC);

CREATE INDEX IF NOT EXISTS idx_workout_logs_athlete_status
  ON workout_logs_local(athlete_id, status);

CREATE INDEX IF NOT EXISTS idx_workout_logs_dirty
  ON workout_logs_local(dirty);

-- Exercise catalog (global + user exercises merged)
CREATE TABLE IF NOT EXISTS exercise_catalog (
  source TEXT NOT NULL,             -- global | user
  id TEXT NOT NULL,
  user_id TEXT,                     -- only set for source='user'
  name TEXT NOT NULL,
  name_lc TEXT NOT NULL,
  category TEXT,
  description TEXT,

  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  -- local-only
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  sync_error TEXT,

  PRIMARY KEY (source, id)
);

CREATE INDEX IF NOT EXISTS idx_ex_catalog_name_lc ON exercise_catalog(name_lc);
CREATE INDEX IF NOT EXISTS idx_ex_catalog_category ON exercise_catalog(category);
CREATE INDEX IF NOT EXISTS idx_ex_catalog_user ON exercise_catalog(user_id);
CREATE INDEX IF NOT EXISTS idx_ex_catalog_dirty ON exercise_catalog(dirty);
`;
