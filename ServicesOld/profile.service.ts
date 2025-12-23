import { supabase } from "@/lib/supabase";
import { profileLocalRepo } from "@/repos/profile.local.repo";
import type { Profile } from "@/types/database.types";
import NetInfo from "@react-native-community/netinfo";

type GetProfileOptions = {
  refresh?: boolean; // force server fetch (if online)
};

async function isOnline() {
  const state = await NetInfo.fetch();
  return state.isConnected === true;
}

function localToProfile(row: any): Profile {
  return {
    ...row,
    // SQLite stores booleans as 0/1
    is_active: row.is_active === 1,
  } as Profile;
}

function profileToLocalInput(p: Profile) {
  return {
    id: p.id,
    first_name: p.first_name,
    last_name: p.last_name,
    email: p.email,
    role: p.role as any,
    is_active: (p.is_active ? 1 : 0) as 0 | 1,
    avatar_url: p.avatar_url ?? null,
    last_seen_at: p.last_seen_at ?? null,
    created_at: (p.created_at as any) ?? null,
    updated_at: (p.updated_at as any) ?? null,
  };
}

class ProfileService {
  async getProfile(userId: string, opts: GetProfileOptions = {}): Promise<Profile | null> {
    // 1) Local-first
    const localRow = await profileLocalRepo.getById(userId);
    const localProfile = localRow ? localToProfile(localRow) : null;

    // If we have local data and no refresh requested, return immediately (offline friendly)
    if (localProfile && !opts.refresh) return localProfile;

    // 2) If offline, return whatever local we had
    if (!(await isOnline())) return localProfile;

    // 3) Remote fetch (online)
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle(); // safer than .single()

    if (error) {
      console.log("Remote profile fetch failed, using local:", error);
      if (localProfile) return localProfile;
      throw error;
    }
    if (data) {
      console.log("TEST", data as Profile)
      const input = profileToLocalInput(data as Profile);
      console.log("LOCAL UPSERT INPUT:", input);
      await profileLocalRepo.upsert(input, { source: "remote" });
      return data as Profile;
    }

    return localProfile;
  }
}

export const profileService = new ProfileService();
