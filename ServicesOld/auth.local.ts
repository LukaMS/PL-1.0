import { getDb } from "@/lib/db";
import { LocalUserRole, profileLocalRepo } from "@/repos/profile.local.repo";
import type { SignUpData } from "@/services/auth.service";

export async function seedLocalStubsOnSignup(params: {
  userId: string;
  email: string;
  signUpData: SignUpData;
}) {
  const { userId, email, signUpData } = params;
  const db = await getDb();
  const now = new Date().toISOString();

  // 1) Seed local profiles row (clean, server-originated)
  await profileLocalRepo.upsert(
    {
      id: userId,
      first_name: signUpData.firstName,
      last_name: signUpData.lastName,
      email,
      role: signUpData.role as LocalUserRole,
      is_active: 1,
      created_at: now,
      updated_at: now,
    },
    { source: "remote" }
  );

  // 2) Seed the role-specific stub row locally
  // (so onboarding can write offline immediately)
  await db.execAsync("BEGIN;");
  try {
    if (signUpData.role === "athlete") {
      await db.runAsync(
        `
        INSERT INTO athlete_profiles (id, dirty, last_modified_at)
        VALUES (?, 0, ?)
        ON CONFLICT(id) DO NOTHING
        `,
        [userId, now]
      );
    } else {
      await db.runAsync(
        `
        INSERT INTO coach_profiles (id, dirty, last_modified_at)
        VALUES (?, 0, ?)
        ON CONFLICT(id) DO NOTHING
        `,
        [userId, now]
      );
    }

    await db.execAsync("COMMIT;");
  } catch (e) {
    await db.execAsync("ROLLBACK;");
    throw e;
  }
}
