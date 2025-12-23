// services/athlete-profile-update.service.ts
import { EditAthleteProfileDraft } from "@/components/athlete/Profile/EditAthleteProfile";
import { athleteProfileLocalRepo } from "@/repos/athleteProfile.local.repo";
import { outboxLocalRepo } from "@/repos/outbox.local.repo";
import { profileLocalRepo } from "@/repos/profile.local.repo";
import { syncService } from "@/services/sync.service";
import type { AthleteProfile, Profile } from "@/types/database.types";

// -------------------- helpers --------------------
function normalizeHandle(v: string) {
  return v.trim().replace(/^@/, "");
}

function uniqueStrings(arr: string[]) {
  return Array.from(new Set(arr.map((s) => String(s).trim()).filter(Boolean)));
}

function parseOptionalFloat(v: string): number | null {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return n;
}

/**
 * Accepts:
 * - "YYYY-MM-DD"
 * - ISO strings
 * Returns ISO string or null.
 */
function parseOptionalDateIso(v: string): string | null {
  const t = v.trim();
  if (!t) return null;
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

// -------------------- main --------------------
export async function saveAthleteProfileEdits(args: {
  profile: Profile;
  athleteProfile: AthleteProfile | null;
  draft: EditAthleteProfileDraft;
}) {
  const now = new Date().toISOString();

  // 1) Validate + normalize
  const first_name = args.draft.first_name.trim();
  const last_name = args.draft.last_name.trim();
  if (!first_name) throw new Error("First name is required");
  if (!last_name) throw new Error("Last name is required");

  const date_of_birth = parseOptionalDateIso(args.draft.date_of_birth);
  const height_cm = parseOptionalFloat(args.draft.height_cm);

  const gender = args.draft.gender.trim() || null;
  const weight_unit = args.draft.weight_unit.trim() || null;
  const distance_unit = args.draft.distance_unit.trim() || null;
  const experience_level = (args.draft.experience_level || "").trim() || null;

  const goals = uniqueStrings(args.draft.goals ?? []);

  const federation = args.draft.federation.trim() || null;
  const country = args.draft.country.trim() || null;
  const biography = args.draft.biography.trim() || null;
  const weight_class = args.draft.weight_class.trim() || null;
  const primary_sport = args.draft.primary_sport.trim() || null;
  const instagram_handle = normalizeHandle(args.draft.instagram_handle);
  const instagram_handleOrNull = instagram_handle ? instagram_handle : null;

  // 2) Local upsert first (mark dirty)
  await profileLocalRepo.upsert(
    {
      id: args.profile.id,
      first_name,
      last_name,
      email: args.profile.email, // keep existing email
      role: args.profile.role as any,
      is_active: (args.profile.is_active ? 1 : 0) as 0 | 1,
      avatar_url: args.profile.avatar_url ?? null,
      last_seen_at: args.profile.last_seen_at ?? null,
      created_at: args.profile.created_at?.toString() ?? now,
      updated_at: now,
    },
    { source: "local" }
  );

  const created_at = args.athleteProfile?.created_at ?? now;

  await athleteProfileLocalRepo.upsert(
    {
      id: args.profile.id,
      created_at, // LocalAthleteRow requires string
      updated_at: now,

      date_of_birth: date_of_birth ?? null,
      gender,
      height_cm: height_cm ?? null,

      weight_unit,
      distance_unit,
      experience_level,

      goals_json: JSON.stringify(goals),

      federation,
      country,
      biography,
      weight_class,
      primary_sport,
      instagram_handle: instagram_handleOrNull,
    },
    { source: "local" }
  );

  // 3) Enqueue 2 outbox rows (server payloads)
  await outboxLocalRepo.enqueue("profiles", args.profile.id, "upsert", {
    id: args.profile.id,
    first_name,
    last_name,
    updated_at: now,
  });

  // Server expects goals array (NOT goals_json)
  // Do NOT send updated_at unless your server table actually has it.
  await outboxLocalRepo.enqueue("athlete_profiles", args.profile.id, "upsert", {
    id: args.profile.id,

    date_of_birth: date_of_birth ?? null,
    gender,
    height_cm: height_cm ?? null,

    weight_unit,
    distance_unit,
    experience_level,

    goals,

    federation,
    country,
    biography,
    weight_class,
    primary_sport,
    instagram_handle: instagram_handleOrNull,
    // created_at not needed on upsert; server defaults it on insert
  });

  await syncService.kick();
  console.log("OUTBOX:", await outboxLocalRepo.peekOldest(10));
}
