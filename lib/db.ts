// db.ts (or wherever you keep your SQLite bootstrapping)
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

  // V3: normalized workout tables (workouts / workout_exercises / workout_sets + metrics)
  if (version < 3) {
    await db.execAsync("BEGIN;");
    try {
      await db.execAsync(createV3SchemaSql);
      await db.execAsync("PRAGMA user_version = 3;");
      await db.execAsync("COMMIT;");
      version = 3;
    } catch (e) {
      await db.execAsync("ROLLBACK;");
      throw e;
    }
  }
}

/**
 * V1: profiles + athlete_profiles + coach_profiles + outbox + sync_state
 * (unchanged from your snippet, kept as-is)
 */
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
  updated_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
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

-- Outbox queue for offline changes (keep for non-workout entities; workouts will upload only on Save)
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

-- Sync state (for tables you sync continuously)
CREATE TABLE IF NOT EXISTS sync_state (
  table_name TEXT PRIMARY KEY,
  last_synced_at TEXT NOT NULL
);
`;

/**
 * V2: exercise catalog (global + user exercises merged)
 * (kept from your snippet)
 */
const createV2SchemaSql = `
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

/**
 * V3: normalized workout tracking + analytics tables.
 * Notes:
 * - No "tonnage" wording; uses total_weight and total_weight_by_* json.
 * - Soft delete supported via deleted_at (you can still hard-delete if you want).
 * - Workouts are meant to upload to Supabase only when user presses Save.
 */
const createV3SchemaSql = `
-- If you previously had the old monolithic workout table in dev, drop it (safe for fresh rebuilds).
DROP TABLE IF EXISTS workout_logs_local;

-- Workouts (one row per session)
CREATE TABLE IF NOT EXISTS workouts_local (
  id TEXT PRIMARY KEY,
  athlete_id TEXT NOT NULL,
  status TEXT NOT NULL,               -- draft | in_progress | completed | discarded
  title_snapshot TEXT NOT NULL DEFAULT 'Workout',
  template_id TEXT,
  notes TEXT,

  started_at TEXT NOT NULL,
  ended_at TEXT,
  duration_sec INTEGER,

  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  -- local-only
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_synced_at TEXT,                -- set after successful "Save upload"
  deleted_at TEXT,
  sync_error TEXT
);

CREATE INDEX IF NOT EXISTS idx_workouts_athlete_ended
  ON workouts_local(athlete_id, ended_at DESC);

CREATE INDEX IF NOT EXISTS idx_workouts_athlete_status
  ON workouts_local(athlete_id, status);

CREATE INDEX IF NOT EXISTS idx_workouts_dirty
  ON workouts_local(dirty);

CREATE INDEX IF NOT EXISTS idx_workouts_deleted
  ON workouts_local(deleted_at);

-- Workout Exercises (one row per exercise instance within a workout; same exercise can appear multiple times)
CREATE TABLE IF NOT EXISTS workout_exercises_local (
  id TEXT PRIMARY KEY,
  workout_id TEXT NOT NULL,

  -- Optional link to exercise_catalog (recommended). If you don't have a catalog entry, keep these NULL and rely on snapshots.
  exercise_source TEXT,               -- global | user (matches exercise_catalog.source)
  exercise_id TEXT,                   -- matches exercise_catalog.id

  -- Snapshots at time of workout (important for history if catalog changes)
  name_snapshot TEXT NOT NULL,
  category_snapshot TEXT,
  equipment_snapshot TEXT,
  variation_snapshot TEXT,
  notes TEXT,

  order_index INTEGER NOT NULL DEFAULT 0,

  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  -- local-only
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  sync_error TEXT,

  FOREIGN KEY (workout_id) REFERENCES workouts_local(id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_source, exercise_id) REFERENCES exercise_catalog(source, id) ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_wex_workout_order
  ON workout_exercises_local(workout_id, order_index);

CREATE INDEX IF NOT EXISTS idx_wex_workout
  ON workout_exercises_local(workout_id);

CREATE INDEX IF NOT EXISTS idx_wex_catalog
  ON workout_exercises_local(exercise_source, exercise_id);

CREATE INDEX IF NOT EXISTS idx_wex_dirty
  ON workout_exercises_local(dirty);

CREATE INDEX IF NOT EXISTS idx_wex_deleted
  ON workout_exercises_local(deleted_at);

-- Workout Sets (one row per set)
CREATE TABLE IF NOT EXISTS workout_sets_local (
  id TEXT PRIMARY KEY,
  workout_exercise_id TEXT NOT NULL,

  order_index INTEGER NOT NULL DEFAULT 0,
  set_type TEXT NOT NULL DEFAULT 'working',   -- warmup | working | backoff | top | amrap | etc.
  is_completed INTEGER NOT NULL DEFAULT 0,

  reps INTEGER,
  weight REAL,
  weight_unit TEXT,                            -- 'kg' | 'lb' etc. (store explicitly, don't assume)
  rpe REAL,
  rir REAL,
  rest_sec INTEGER,
  tempo TEXT,
  notes TEXT,

  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  -- local-only
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  sync_error TEXT,

  FOREIGN KEY (workout_exercise_id) REFERENCES workout_exercises_local(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_wset_exercise_order
  ON workout_sets_local(workout_exercise_id, order_index);

CREATE INDEX IF NOT EXISTS idx_wset_exercise
  ON workout_sets_local(workout_exercise_id);

CREATE INDEX IF NOT EXISTS idx_wset_dirty
  ON workout_sets_local(dirty);

CREATE INDEX IF NOT EXISTS idx_wset_deleted
  ON workout_sets_local(deleted_at);

-- Workout-level Metrics (fast dashboard queries; computed at Save time)
CREATE TABLE IF NOT EXISTS workout_metrics_local (
  workout_id TEXT PRIMARY KEY,

  exercise_count INTEGER NOT NULL DEFAULT 0,
  set_count_total INTEGER NOT NULL DEFAULT 0,
  set_count_completed INTEGER NOT NULL DEFAULT 0,
  rep_count_total INTEGER NOT NULL DEFAULT 0,

  -- Avoid "tonnage": store total weight moved (sum of weight * reps for completed sets)
  total_weight REAL NOT NULL DEFAULT 0,

  max_weight REAL,
  avg_rpe REAL,
  has_notes INTEGER NOT NULL DEFAULT 0,

  -- Optional rollups (keep JSON for flexible categorization)
  total_weight_by_category_json TEXT,
  set_count_by_category_json TEXT,

  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  -- local-only
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  FOREIGN KEY (workout_id) REFERENCES workouts_local(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_wmetrics_dirty
  ON workout_metrics_local(dirty);

-- Exercise-instance Metrics (fast per-exercise charts; computed at Save time)
CREATE TABLE IF NOT EXISTS workout_exercise_metrics_local (
  workout_exercise_id TEXT PRIMARY KEY,

  set_count_total INTEGER NOT NULL DEFAULT 0,
  set_count_completed INTEGER NOT NULL DEFAULT 0,
  rep_count_total INTEGER NOT NULL DEFAULT 0,

  total_weight REAL NOT NULL DEFAULT 0,
  max_weight REAL,
  avg_rpe REAL,

  -- Optional: store best estimated 1RM for the exercise instance (if you compute it)
  top_set_e1rm REAL,

  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  -- local-only
  dirty INTEGER NOT NULL DEFAULT 0,
  last_modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

  FOREIGN KEY (workout_exercise_id) REFERENCES workout_exercises_local(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_wexmetrics_dirty
  ON workout_exercise_metrics_local(dirty);
`;
