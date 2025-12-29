import HistoryPageComponent, {
  HistoryWorkoutTile,
} from "@/components/athlete/History/HistoryPageComponent";
import { useAuth } from "@/providers/AuthContext";
import { historyService } from "@/services/history.service";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";

export default function HistoryScreen() {
  const { user } = useAuth();
  const athleteId = user?.id ?? null;

  const [tiles, setTiles] = useState<HistoryWorkoutTile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [athleteId]);

  const loadHistory = async () => {
    if (!athleteId) return;

    try {
      setLoading(true);
      const data = await historyService.getWorkoutHistoryTiles(athleteId, {
        limit: 100,
        offset: 0,
      });
      setTiles(data);
    } catch (e) {
      console.error("History load error:", e);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  };

  const onWorkoutPress = (workoutId: string) => {
    // Mock for now:
    console.log("Pressed workout:", workoutId);
    router.push({
      pathname: "/(athlete)/[workoutId]",
      params: { workoutId },
    });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const formatDuration = (sec: number | null) => {
    if (!sec || sec <= 0) return "0 min";
    const minutes = Math.round(sec / 60);
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins} min`;
  };

  const thisWeekCount = useMemo(() => {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    return tiles.filter((t) => {
      const d = new Date(t.startedAt);
      return d >= weekAgo;
    }).length;
  }, [tiles]);

  const totalWeightK = useMemo(() => {
    const total = tiles.reduce((sum, t) => sum + (t.totalWeight || 0), 0);
    return Math.round(total / 1000);
  }, [tiles]);

  return (
    <HistoryPageComponent
      refreshing={refreshing}
      onRefresh={onRefresh}
      loading={loading}
      tiles={tiles}
      thisWeekCount={thisWeekCount}
      totalWeightK={totalWeightK}
      formatDate={formatDate}
      formatDuration={formatDuration}
      onWorkoutPress={onWorkoutPress}
    />
  );
}
