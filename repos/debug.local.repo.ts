import { getDb } from "@/lib/db";

export async function debugDumpLocalTables() {
  const db = await getDb();

  const profiles = await db.getAllAsync<any>(`SELECT * FROM profiles`);
  const athlete = await db.getAllAsync<any>(`SELECT * FROM athlete_profiles`);
  const coach = await db.getAllAsync<any>(`SELECT * FROM coach_profiles`);
  const workouts = await db.getAllAsync<any>(`SELECT * FROM workouts_local`);
  const workoutExercises = await db.getAllAsync<any>(
    `SELECT * FROM workout_exercises_local`
  );
  const workoutSets = await db.getAllAsync<any>(
    `SELECT * FROM workout_sets_local`
  );
  const workoutMetrics = await db.getAllAsync<any>(
    `SELECT * FROM workout_metrics_local`
  );
  const workoutExerciseMetrics = await db.getAllAsync<any>(
    `SELECT * FROM workout_exercise_metrics_local`
  );
  const outbox = await db.getAllAsync<any>(`SELECT * FROM outbox`);

  console.log("\n===== LOCAL SQLITE DUMP =====");
  console.log("profiles:", profiles);
  console.log("athlete_profiles:", athlete);
  console.log("coach_profiles:", coach);
  console.log("outbox:", outbox);
  console.log("workouts: ", workouts);
  console.log("exercises: ", workoutExercises);
  console.log("sets: ", workoutSets);
  console.log("metrics: ", workoutMetrics);
  console.log("exercise metrics: ", workoutExerciseMetrics);
  console.log("===== END DUMP =====\n");
}

export async function purgeAllLocalData() {
  const db = await getDb();

  await db.execAsync("BEGIN;");
  try {
    // Order matters if foreign keys are enforced
    await db.runAsync(`DELETE FROM outbox`);
    await db.runAsync(`DELETE FROM sync_state`);

    await db.runAsync(`DELETE FROM athlete_profiles`);
    await db.runAsync(`DELETE FROM coach_profiles`);
    await db.runAsync(`DELETE FROM profiles`);

    // Later:
    await db.runAsync(`DELETE FROM workouts_local`);
    await db.runAsync(`DELETE FROM workout_sets_local`);
    await db.runAsync(`DELETE FROM workout_metrics_local`);
    await db.runAsync(`DELETE FROM workout_exercises_local`);
    await db.runAsync(`DELETE FROM workout_exercise_metrics_local`);

    await db.execAsync("COMMIT;");
  } catch (e) {
    await db.execAsync("ROLLBACK;");
    throw e;
  }
}

export async function devWipeWorkouts() {
  const db = await getDb();

  await db.execAsync(`
    PRAGMA foreign_keys = OFF;

    DELETE FROM workout_logs_local;
    DELETE FROM outbox;

    -- If you have child tables (only if you use them):
    -- DELETE FROM workout_exercises;
    -- DELETE FROM workout_sets;

    PRAGMA foreign_keys = ON;
  `);

  console.log("✅ wiped workout_logs (+ outbox)");
}
