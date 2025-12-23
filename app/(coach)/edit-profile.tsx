import { supabase } from "@/lib/supabase";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, YStack } from "tamagui";

import EditCoachProfileForm, {
  EditCoachProfileDraft,
} from "@/components/coach/Profile/EditCoachProfileComponent";
import { saveCoachProfileEdits, userService } from "@/services/user.service";
import type { CoachProfile, Profile } from "@/types/database.types";

function buildDraft(
  profile: Profile | null,
  coach: CoachProfile | null
): EditCoachProfileDraft {
  return {
    first_name: profile?.first_name ?? "",
    last_name: profile?.last_name ?? "",

    location: coach?.location ?? "",
    biography: coach?.biography ?? "",
    instagram_handle: coach?.instagram_handle ?? "",
    website: coach?.website ?? "",
    certifications: coach?.certifications ?? "",

    years_coaching:
      coach?.years_coaching != null ? String(coach.years_coaching) : "",
    coaching_format: (coach?.coaching_format ?? "") as any,
    monthly_rate: coach?.monthly_rate != null ? String(coach.monthly_rate) : "",
    accepting_new: coach?.accepting_new ?? true,

    specialties: (coach?.specialties ?? []) as any,
    athlete_levels: (coach?.athlete_levels ?? []) as any,
  };
}

export default function EditCoachProfileScreen() {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [coachProfile, setCoachProfile] = useState<CoachProfile | null>(null);

  const [draft, setDraft] = useState<EditCoachProfileDraft>(() =>
    buildDraft(null, null)
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    const uid = data.user?.id;

    if (!uid) {
      setLoading(false);
      return;
    }

    const p = await userService.getProfile(uid, { refresh: false });
    const c = await userService.getCoachProfile(uid, {
      refresh: false,
    });

    setProfile(p);
    setCoachProfile(c);

    setDraft(buildDraft(p, c));
    setLoading(false);
  }, []);

  useEffect(() => {
    load().catch((e) => {
      console.log("EditCoachProfileScreen load error:", e);
      setLoading(false);
    });
  }, [load]);

  const onCancel = () => router.back();

  const onSave = async () => {
    if (!profile) return;

    setSaving(true);
    try {
      console.log("TEST");
      await saveCoachProfileEdits({ profile, coachProfile, draft });
      router.back();
    } catch (e: any) {
      console.log("Save failed:", e?.message ?? e);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: "#f5f5f5" }}
        edges={["top"]}
      >
        <YStack f={1} ai="center" jc="center" p="$4">
          <Text color="$gray11">Loading…</Text>
        </YStack>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#f5f5f5" }}
      edges={["top"]}
    >
      <ScrollView>
        <EditCoachProfileForm
          profile={profile}
          coachProfile={coachProfile}
          draft={draft}
          setDraft={setDraft}
          onCancel={onCancel}
          onSave={onSave}
          saving={saving}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
