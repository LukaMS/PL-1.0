import EditAthleteProfileForm, {
  EditAthleteProfileDraft,
} from "@/components/athlete/Profile/EditAthleteProfile";
import { supabase } from "@/lib/supabase";
import { saveAthleteProfileEdits, userService } from "@/services/user.service";
import type { AthleteProfile, Profile } from "@/types/database.types";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function EditAthleteProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [athleteProfile, setAthleteProfile] = useState<AthleteProfile | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [draft, setDraft] = useState<EditAthleteProfileDraft>({
    first_name: "",
    last_name: "",
    date_of_birth: "",
    gender: "",
    height_cm: "",
    weight_unit: "lbs",
    distance_unit: "km",
    experience_level: "",
    goals: [],
    federation: "",
    country: "",
    biography: "",
    weight_class: "",
    primary_sport: "",
    instagram_handle: "",
  });

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id;
      if (!uid) {
        setLoading(false);
        return;
      }

      const p = await userService.getProfile(uid);
      const a = await userService.getAthleteProfile(uid);

      setProfile(p);
      setAthleteProfile(a);

      setDraft((d) => ({
        ...d,
        first_name: p?.first_name ?? "",
        last_name: p?.last_name ?? "",
        date_of_birth: (a as any)?.date_of_birth ?? "",
        gender: (a as any)?.gender ?? "",
        height_cm:
          (a as any)?.height_cm != null ? String((a as any).height_cm) : "",
        weight_unit: (a as any)?.weight_unit ?? "lbs",
        distance_unit: (a as any)?.distance_unit ?? "km",
        experience_level: ((a as any)?.experience_level ?? "") as any,
        federation: (a as any)?.federation ?? "",
        country: (a as any)?.country ?? "",
        biography: (a as any)?.biography ?? "",
        weight_class: (a as any)?.weight_class ?? "",
        primary_sport: (a as any)?.primary_sport ?? "",
        instagram_handle: (a as any)?.instagram_handle ?? "",
      }));

      setLoading(false);
    })().catch(() => setLoading(false));
  }, []);

  const onCancel = () => router.back();
  const onSave = async () => {
    if (!profile) return;

    setSaving(true);
    try {
      console.log("TEST");
      await saveAthleteProfileEdits({ profile, athleteProfile, draft });
      router.back();
    } catch (e: any) {
      console.log("Save failed:", e?.message ?? e);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#f5f5f5" }}
      edges={["top"]}
    >
      <ScrollView>
        <EditAthleteProfileForm
          profile={profile}
          athleteProfile={athleteProfile}
          draft={draft}
          setDraft={setDraft}
          onCancel={onCancel}
          onSave={onSave}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
