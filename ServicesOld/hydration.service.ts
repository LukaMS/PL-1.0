import { supabase } from "@/lib/supabase";
import { athleteProfileLocalRepo } from "@/repos/athleteProfile.local.repo";
import { coachProfileLocalRepo } from "@/repos/coachProfile.local.repo";
import { profileLocalRepo } from "@/repos/profile.local.repo";
import NetInfo from "@react-native-community/netinfo";

async function isOnline() {
  const s = await NetInfo.fetch();
  return s.isConnected === true;
}

/**
 * Pulls the signed-in user's server state into SQLite.
 * Call this right after successful sign-in (or SIGNED_IN auth event).
 */
export async function hydrateUserFromServer(userId: string) {
  if (!(await isOnline())) return;

  // 1) profiles
  const { data: profile, error: pErr } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (pErr) throw pErr;
  if (!profile) return;

  await profileLocalRepo.upsert(
    {
      id: profile.id,
      first_name: profile.first_name,
      last_name: profile.last_name,
      email: profile.email,
      role: profile.role,
      is_active: profile.is_active ? 1 : 0,
      avatar_url: profile.avatar_url ?? null,
      last_seen_at: profile.last_seen_at ?? null,
      created_at: profile.created_at ?? null,
      updated_at: profile.updated_at ?? null,
    },
    { source: "remote" }
  );

  // 2) role table
  if (profile.role === "athlete") {
    const { data: ath, error: aErr } = await supabase
      .from("athlete_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (aErr) throw aErr;

    if (ath) {
      await athleteProfileLocalRepo.upsert(
        {
          id: userId,
          date_of_birth: ath.date_of_birth ?? null,
          gender: ath.gender ?? null,
          height_cm: ath.height_cm ?? null,
          weight_unit: ath.weight_unit ?? null,
          distance_unit: ath.distance_unit ?? null,
          experience_level: ath.experience_level ?? null,
          goals_json: JSON.stringify(ath.goals ?? []),
          federation: ath.federation ?? null,
          country: ath.country ?? null,
          biography: ath.biography ?? null,
          weight_class: ath.weight_class ?? null,
          primary_sport: ath.primary_sport ?? null,
          instagram_handle: ath.instagram_handle ?? null,
          updated_at: new Date().toISOString(),
        },
        { source: "remote" }
      );
    }
  } else {
    const { data: coach, error: cErr } = await supabase
      .from("coach_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (cErr) throw cErr;

    if (coach) {
      await coachProfileLocalRepo.upsert(
        {
          id: userId,
          years_coaching: coach.years_coaching ?? null,
          coaching_format: coach.coaching_format ?? null,
          accepting_new: coach.accepting_new == null ? null : (coach.accepting_new ? 1 : 0),
          specialties_json: JSON.stringify(coach.specialties ?? []),
          athlete_levels_json: JSON.stringify(coach.athlete_levels ?? []),
          monthly_rate: coach.monthly_rate ?? null,
          location: coach.location ?? null,
          biography: coach.biography ?? null,
          instagram_handle: coach.instagram_handle ?? null,
          website: coach.website ?? null,
          certifications: coach.certifications ?? null,
          gender: coach.gender ?? null,
          updated_at: new Date().toISOString(),
        },
        { source: "remote" }
      );
    }
  }
}
