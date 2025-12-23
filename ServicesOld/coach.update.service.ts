// services/coach-profile-update.service.ts
import { EditCoachProfileDraft } from "@/components/coach/Profile/EditCoachProfileComponent";
import { coachProfileLocalRepo } from "@/repos/coachProfile.local.repo";
import { outboxLocalRepo } from "@/repos/outbox.local.repo";
import { profileLocalRepo } from "@/repos/profile.local.repo";
import { syncService } from "@/services/sync.service";
import type {
  CoachProfile,
  CoachingFormat,
  Profile,
} from "@/types/database.types";

function normalizeHandle(v: string) {
  return v.trim().replace(/^@/, "");
}

function uniqueStrings(arr: string[]) {
  return Array.from(new Set(arr.map((s) => String(s).trim()).filter(Boolean)));
}

function parseOptionalInt(v: string): number | null {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return Math.floor(n);
}

function parseOptionalFloat(v: string): number | null {
  const t = v.trim();
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  return n;
}

export async function saveCoachProfileEdits(args: {
  profile: Profile;
  coachProfile: CoachProfile | null;
  draft: EditCoachProfileDraft;
}) {
  const now = new Date().toISOString();

  // 1) Validate + normalize
  const first_name = args.draft.first_name.trim();
  const last_name = args.draft.last_name.trim();
  if (!first_name) throw new Error("First name is required");
  if (!last_name) throw new Error("Last name is required");

  const years_coaching = parseOptionalInt(args.draft.years_coaching);
  const monthly_rate = parseOptionalFloat(args.draft.monthly_rate);

  const specialties = uniqueStrings(args.draft.specialties);
  const athlete_levels = uniqueStrings(args.draft.athlete_levels);

  const coaching_format = (args.draft.coaching_format ||
    null) as CoachingFormat | null;

  const instagram_handle = normalizeHandle(args.draft.instagram_handle);
  const website = args.draft.website.trim();
  const certifications = args.draft.certifications;

  // 2) Local upsert first (mark dirty)
  await profileLocalRepo.upsert(
    {
      id: args.profile.id,
      first_name,
      last_name,
      email: args.profile.email,
      role: args.profile.role as any,
      is_active: (args.profile.is_active ? 1 : 0) as 0 | 1,
      avatar_url: args.profile.avatar_url ?? null,
      last_seen_at: args.profile.last_seen_at ?? null,
      created_at: args.profile.created_at.toString() ?? now,
      updated_at: now,
    },
    { source: "local" }
  );

  const created_at = args.coachProfile?.created_at ?? now;

  await coachProfileLocalRepo.upsert(
    {
      id: args.profile.id,
      created_at, // your LocalCoachRow requires string
      updated_at: now,

      years_coaching: years_coaching ?? null,
      coaching_format: coaching_format ?? null,
      accepting_new: (args.draft.accepting_new ? 1 : 0) as 0 | 1,

      specialties_json: JSON.stringify(specialties),
      athlete_levels_json: JSON.stringify(athlete_levels),

      monthly_rate: monthly_rate ?? null,
      location: args.draft.location || null,
      biography: args.draft.biography || null,
      instagram_handle: instagram_handle || null,
      website: website || null,
      certifications: certifications || null,
      gender: args.coachProfile?.gender ?? null,
    },
    { source: "local" }
  );

  // 3) Enqueue 2 outbox rows (server payloads)
  // Note: server uses arrays + boolean (based on your hydration logic)
  await outboxLocalRepo.enqueue("profiles", args.profile.id, "upsert", {
    id: args.profile.id,
    first_name,
    last_name,
    updated_at: now,
  });

  await outboxLocalRepo.enqueue("coach_profiles", args.profile.id, "upsert", {
    id: args.profile.id,
    years_coaching: years_coaching ?? null,
    biography: args.draft.biography || null,
    specialties,
    coaching_format: coaching_format ?? null,
    accepting_new: args.draft.accepting_new,
    athlete_levels,
    location: args.draft.location || null,
    instagram_handle: instagram_handle || null,
    monthly_rate: monthly_rate ?? null,
    website: website || null,
    certifications: certifications || null,
    updated_at: now,
  });
  await syncService.kick();
  console.log("OUTBOX:", await outboxLocalRepo.peekOldest(10));
}
