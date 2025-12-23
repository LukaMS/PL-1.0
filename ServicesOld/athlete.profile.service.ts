// services/athlete.profile.service.ts
import { supabase } from "@/lib/supabase";
import { athleteProfileLocalRepo } from "@/repos/athleteProfile.local.repo";
import type { AthleteProfile } from "@/types/database.types";
import NetInfo from "@react-native-community/netinfo";

type GetAthleteProfileOptions = {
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
  if (typeof value === "string") return safeJsonStringArray(value); // fallback if stringified
  return [];
}

// Local row -> AthleteProfile (clean)
function localToAthleteProfile(row: any): AthleteProfile {
  return {
    id: row.id,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,

    date_of_birth: row.date_of_birth ?? null,
    gender: row.gender ?? null,
    height_cm: row.height_cm ?? null,

    weight_unit: row.weight_unit ?? null,
    distance_unit: row.distance_unit ?? null,
    experience_level: row.experience_level ?? null,

    goals: safeJsonStringArray(row.goals_json),

    federation: row.federation ?? null,
    country: row.country ?? null,
    biography: row.biography ?? null,
    weight_class: row.weight_class ?? null,
    primary_sport: row.primary_sport ?? null,
    instagram_handle: row.instagram_handle ?? null,
  };
}

function athleteProfileToLocalInput(p: AthleteProfile) {
  const now = new Date().toISOString();

  return {
    id: p.id,
    created_at: p.created_at ?? now,

    date_of_birth: p.date_of_birth ?? null,
    gender: p.gender ?? null,
    height_cm: p.height_cm ?? null,

    weight_unit: p.weight_unit ?? null,
    distance_unit: p.distance_unit ?? null,
    experience_level: p.experience_level ?? null,

    goals_json: JSON.stringify(p.goals ?? []),

    federation: p.federation ?? null,
    country: p.country ?? null,
    biography: p.biography ?? null,
    weight_class: p.weight_class ?? null,
    primary_sport: p.primary_sport ?? null,
    instagram_handle: p.instagram_handle ?? null,

    // local rows benefit from updated_at even if server table doesn't
    updated_at: p.updated_at ?? now,
  };
}

class AthleteProfileService {
  async getAthleteProfile(
    userId: string,
    opts: GetAthleteProfileOptions = {}
  ): Promise<AthleteProfile | null> {
    // 1) Local-first
    const localRow = await athleteProfileLocalRepo.getById(userId);
    const local = localRow ? localToAthleteProfile(localRow) : null;

    // ✅ important: don't overwrite dirty local edits with remote
    if ((localRow as any)?.dirty === 1) return local;

    if (local && !opts.refresh) return local;

    // 2) Offline -> return local
    if (!(await isOnline())) return local;

    // 3) Remote fetch
    const { data, error } = await supabase
      .from("athlete_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.log("Remote athlete profile fetch failed, using local:", error);
      if (local) return local;
      throw error;
    }

    if (!data) return local;

    // Normalize remote (server likely uses arrays like goals text[])
    const normalized: AthleteProfile = {
      id: data.id,

      created_at: (data as any).created_at ?? null,
      // server table may not have updated_at; keep null unless it exists
      updated_at: (data as any).updated_at ?? null,

      date_of_birth: (data as any).date_of_birth ?? null,
      gender: (data as any).gender ?? null,
      height_cm: (data as any).height_cm ?? null,

      weight_unit: (data as any).weight_unit ?? null,
      distance_unit: (data as any).distance_unit ?? null,
      experience_level: (data as any).experience_level ?? null,

      goals: normalizeRemoteArray((data as any).goals),

      federation: (data as any).federation ?? null,
      country: (data as any).country ?? null,
      biography: (data as any).biography ?? null,
      weight_class: (data as any).weight_class ?? null,
      primary_sport: (data as any).primary_sport ?? null,
      instagram_handle: (data as any).instagram_handle ?? null,
    };

    await athleteProfileLocalRepo.upsert(
      athleteProfileToLocalInput(normalized),
      {
        source: "remote",
      }
    );

    return normalized;
  }
}

export const athleteProfileService = new AthleteProfileService();
