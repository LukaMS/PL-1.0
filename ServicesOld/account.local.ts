import { getDb } from "@/lib/db";

/**
 * Deletes all local data for a given user.
 * Expand this later (workouts, logs, messages, etc.) as you add tables.
 */
export async function purgeLocalUserData(userId: string) {
  const db = await getDb();

  await db.execAsync("BEGIN;");
  try {
    // If you have FK cascade from profiles -> athlete/coach, deleting profiles is enough.
    // But doing explicit deletes is fine and clearer.
    await db.runAsync(`DELETE FROM athlete_profiles WHERE id = ?`, [userId]);
    await db.runAsync(`DELETE FROM coach_profiles WHERE id = ?`, [userId]);
    await db.runAsync(`DELETE FROM profiles WHERE id = ?`, [userId]);

    // Remove any pending queued operations for this user
    // (Right now your record_id is userId for these profile tables)
    await db.runAsync(`DELETE FROM outbox WHERE record_id = ?`, [userId]);

    // Optional: clear sync state so future logins start fresh
    await db.runAsync(`DELETE FROM sync_state`, []);

    await db.execAsync("COMMIT;");
  } catch (e) {
    await db.execAsync("ROLLBACK;");
    throw e;
  }
}
