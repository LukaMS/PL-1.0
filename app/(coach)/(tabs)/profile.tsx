import CoachProfileComponent from "@/components/coach/Profile/CoachProfileComponent";
import { supabase } from "@/lib/supabase";
import { userService } from "@/services/user.service";
import type { CoachProfile, Profile } from "@/types/database.types";
import { useFocusEffect } from "@react-navigation/native"; // ✅ add this
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, YStack } from "tamagui";

export default function CoachProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [coachProfile, setCoachProfile] = useState<CoachProfile | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (refresh: boolean) => {
    const { data } = await supabase.auth.getUser();
    const uid = data.user?.id;

    if (!uid) {
      setProfile(null);
      setCoachProfile(null);
      setLoading(false);
      return;
    }

    const p = await userService.getProfile(uid, { refresh });
    const c = await userService.getCoachProfile(uid, { refresh });

    setProfile(p);
    setCoachProfile(c);
    setLoading(false);
  }, []);

  const stats = useMemo(
    () => ({
      totalAthletes: 8,
      activePrograms: 3,
      totalProgramsCreated: 12,
      averageAthleteRetention: "10 weeks",
      totalWorkoutsCoached: 146,
      successStories: 5,
    }),
    []
  );

  // ✅ Optional fake achievements too
  const achievements = useMemo(
    () => [
      {
        id: "a1",
        title: "Top Coach",
        description: "Maintained high athlete retention",
        icon: "trophy",
        date: "2025-12-01",
      },
      {
        id: "a2",
        title: "5 Success Stories",
        description: "Helped athletes hit new PRs",
        icon: "star",
        date: "2025-11-15",
      },
      {
        id: "a3",
        title: "Program Builder",
        description: "Created 10+ training programs",
        icon: "award",
        date: "2025-10-20",
      },
    ],
    []
  );

  useEffect(() => {
    load(false).catch((e) => {
      console.log("Coach profile load error:", e);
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

  const handleEditProfile = () => {
    router.push("/(coach)/edit-profile");
  };

  if (loading) {
    return (
      <YStack f={1} ai="center" jc="center" backgroundColor="#f5f5f5" p="$4">
        <Text color="$gray11">Loading profile…</Text>
      </YStack>
    );
  }

  return (
    <CoachProfileComponent
      profile={profile as any}
      coachProfile={coachProfile as any}
      refreshing={refreshing}
      onRefresh={onRefresh}
      handleEditProfile={handleEditProfile}
      handleSettingsPress={() => {}}
      handleViewAchievements={() => {}}
      stats={stats}
      achievements={achievements}
    />
  );
}
