import AthleteProfileComponent from "@/components/athlete/Profile/AthleteProfileComponent";
import { supabase } from "@/lib/supabase";
import { userService } from "@/services/user.service";
import type { AthleteProfile, Profile } from "@/types/database.types";
import { useFocusEffect } from "@react-navigation/native";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, YStack } from "tamagui";

export default function AthleteProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [athleteProfile, setAthleteProfile] = useState<AthleteProfile | null>(
    null
  );
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const stats = useMemo(
    () => ({
      totalWorkouts: 24,
      totalVolume: "128k",
    }),
    []
  );

  const topPRs = useMemo(() => [], []); // plug real PRs later

  const load = useCallback(async (refresh: boolean) => {
    const { data } = await supabase.auth.getUser();
    const uid = data.user?.id;

    if (!uid) {
      setProfile(null);
      setAthleteProfile(null);
      setLoading(false);
      return;
    }

    const p = await userService.getProfile(uid, { refresh });
    const a = await userService.getAthleteProfile(uid, { refresh });

    setProfile(p);
    setAthleteProfile(a);
    setLoading(false);
  }, []);

  useEffect(() => {
    load(false).catch((e) => {
      console.log("Athlete profile load error:", e);
      setLoading(false);
    });
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load(false).catch((e) => console.log("Focus reload failed:", e));
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load(true);
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const handleEditProfile = () => router.push("/(athlete)/edit-profile");

  if (loading) {
    return (
      <YStack f={1} ai="center" jc="center" backgroundColor="#f5f5f5" p="$4">
        <Text color="$gray11">Loading profile…</Text>
      </YStack>
    );
  }

  return (
    <AthleteProfileComponent
      profile={profile as any}
      athleteProfile={athleteProfile as any}
      refreshing={refreshing}
      onRefresh={onRefresh}
      handleSettingsPress={() => {}}
      handleEditProfile={handleEditProfile}
      stats={stats}
      topPRs={topPRs as any}
    />
  );
}
