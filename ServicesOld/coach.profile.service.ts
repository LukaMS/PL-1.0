// services/coach-profile.service.ts
import { supabase } from "@/lib/supabase";
import { coachProfileLocalRepo } from "@/repos/coachProfile.local.repo";
import type { CoachProfile, CoachingFormat } from "@/types/database.types";
import NetInfo from "@react-native-community/netinfo";

type GetCoachProfileOptions = {
  refresh?: boolean;
};

async function isOnline() {
  const state = await NetInfo.fetch();
  return state.isConnected === true;
}

function safeJsonStringArray(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}

function normalizeRemoteArray(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean).map(String);
  if (typeof value === "string") return safeJsonStringArray(value); // fallback if ever stringified
  return [];
}

// Local row -> CoachProfile (clean)
function localToCoachProfile(row: any): CoachProfile {
  return {
    id: row.id,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,

    years_coaching: row.years_coaching ?? null,
    biography: row.biography ?? null,

    specialties: safeJsonStringArray(row.specialties_json),
    coaching_format: (row.coaching_format ?? null) as CoachingFormat | null,

    accepting_new: row.accepting_new === 1,

    athlete_levels: safeJsonStringArray(row.athlete_levels_json),

    location: row.location ?? null,
    instagram_handle: row.instagram_handle ?? null,
    monthly_rate: row.monthly_rate ?? null,
    website: row.website ?? null,
    certifications: row.certifications ?? null,
    gender: row.gender ?? null,
  };
}

function coachProfileToLocalInput(p: CoachProfile) {
  const now = new Date().toISOString();

  return {
    id: p.id,
    created_at: p.created_at ?? now,

    years_coaching: p.years_coaching ?? null,
    biography: p.biography ?? null,

    specialties_json: JSON.stringify(p.specialties ?? []),
    coaching_format: p.coaching_format ?? null,
    accepting_new: (p.accepting_new ? 1 : 0) as 0 | 1,
    athlete_levels_json: JSON.stringify(p.athlete_levels ?? []),

    location: p.location ?? null,
    instagram_handle: p.instagram_handle ?? null,
    monthly_rate: p.monthly_rate ?? null,
    website: p.website ?? null,
    certifications: p.certifications ?? null,
    updated_at: p.updated_at ?? now,
    gender: p.gender ?? null,
  };
}

class CoachProfileService {
  async getCoachProfile(
    userId: string,
    opts: GetCoachProfileOptions = {}
  ): Promise<CoachProfile | null> {
    // 1) Local-first
    const localRow = await coachProfileLocalRepo.getById(userId);
    const local = localRow ? localToCoachProfile(localRow) : null;

    if (local && !opts.refresh) return local;

    // 2) Offline -> return local
    if (!(await isOnline())) return local;

    // 3) Remote fetch
    const { data, error } = await supabase
      .from("coach_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.log("Remote coach profile fetch failed, using local:", error);
      if (local) return local;
      throw error;
    }

    if (!data) return local;

    // Normalize remote (server table likely uses arrays not *_json)
    const normalized: CoachProfile = {
      id: data.id,

      created_at: (data as any).created_at ?? null,
      updated_at: (data as any).updated_at ?? null,

      years_coaching: (data as any).years_coaching ?? null,
      biography: (data as any).biography ?? null,

      specialties: normalizeRemoteArray((data as any).specialties),
      coaching_format: ((data as any).coaching_format ??
        null) as CoachingFormat | null,

      accepting_new: Boolean((data as any).accepting_new),

      athlete_levels: normalizeRemoteArray((data as any).athlete_levels),

      location: (data as any).location ?? null,
      instagram_handle: (data as any).instagram_handle ?? null,
      monthly_rate: (data as any).monthly_rate ?? null,
      website: (data as any).website ?? null,
      certifications: (data as any).certifications ?? null,
      gender: (data as any).gender ?? null,
    };

    await coachProfileLocalRepo.upsert(coachProfileToLocalInput(normalized), {
      source: "remote",
    });
    return normalized;
  }
}

export const coachProfileService = new CoachProfileService();
