import { useActiveWorkout } from "@/providers/ActiveWorkout.provider";
import { exerciseCatalogService } from "@/services/exerciseCatalog.service";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useColorScheme } from "react-native";
import { H2, Paragraph, YStack } from "tamagui";

import { ActiveWorkoutScreenUI } from "@/components/athlete/Workout/ActiveWorkoutScreen";

type CatalogRow = {
  id: string;
  source: string;
  name: string;
  category?: string | null;
  description?: string | null;
};

function formatTime(n: number) {
  const m = Math.floor(n / 60);
  const s = n % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return `${mm}:${ss}`;
}

function inferStartMs(payload: any): number {
  const candidates = [
    payload?.started_at,
    payload?.started_at_utc,
    payload?.startedAt,
    payload?.startedAtMs,
    payload?.created_at,
    payload?.createdAt,
  ].filter(Boolean);

  for (const c of candidates) {
    if (typeof c === "number" && Number.isFinite(c)) {
      // could be seconds or ms; assume seconds if too small
      return c < 10_000_000_000 ? c * 1000 : c;
    }
    if (typeof c === "string") {
      const ms = Date.parse(c);
      if (!Number.isNaN(ms)) return ms;
    }
  }

  return Date.now();
}

export default function ActiveWorkoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const { state, actions } = useActiveWorkout();

  const scheme = useColorScheme();
  const isDark = scheme === "light";

  const payload = state.payload;

  useEffect(() => {
    (async () => {
      await actions.ensureCatalogReady();

      if (
        params.id &&
        (!state.workoutLogId || state.workoutLogId !== params.id)
      ) {
        await actions.loadWorkout(params.id);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const startMsRef = useRef<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const workoutKey = params.id ?? state.workoutLogId ?? "active";

  useEffect(() => {
    if (!payload) return;

    // reset timer when you load a different workout
    startMsRef.current = inferStartMs(payload);

    const tick = () => {
      const start = startMsRef.current ?? Date.now();
      const diff = Math.max(0, Math.floor((Date.now() - start) / 1000));
      setElapsedSec(diff);
    };

    tick();
    const intervalId = setInterval(tick, 1000);
    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workoutKey]);

  // ---- Notes (keep UI snappy, commit draft with a small debounce)
  const [notes, setNotes] = useState("");
  const notesDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setNotes(payload?.notes ?? "");
  }, [payload?.notes]);

  const setNotesAndPersist = (t: string) => {
    setNotes(t);
    actions.updateNotesLocal(t);

    if (notesDebounceRef.current) clearTimeout(notesDebounceRef.current);
    notesDebounceRef.current = setTimeout(() => {
      // don’t await to keep UX snappy
      actions.commitDraft();
    }, 600);
  };

  // ---- Exercise picker (feed the demo picker sheet with a list)
  const [pickerOpen, setPickerOpen] = useState(false);
  const [catalog, setCatalog] = useState<CatalogRow[]>([]);

  const loadCatalog = async () => {
    const rows = await exerciseCatalogService.search({ query: "", limit: 500 });
    setCatalog(rows);
  };

  // ---- Map your real payload -> the demo UI shape
  const workout = useMemo(() => {
    if (!payload) return null;
    return {
      id: params.id ?? state.workoutLogId ?? "active",
      name: payload.title_snapshot ?? "Active Workout",
    };
  }, [payload?.title_snapshot, params.id, state.workoutLogId]);

  const exercises = useMemo(() => {
    if (!payload) return [];

    return (payload.exercises ?? []).map((ex: any) => ({
      id: ex.workout_exercise_id,
      exercise: {
        id: ex.exercise_id ?? ex.workout_exercise_id,
        name: ex.name_snapshot,
        category: ex.category_snapshot ?? "uncategorized",
      },
      sets: (ex.sets ?? []).map((s: any) => ({
        id: s.set_id,
        set_number: s.set_number,
        weight: s.weight ?? null,
        reps: s.reps ?? null,
        rpe: s.rpe ?? null,
        completed: !!s.completed,
      })),
    }));
  }, [payload]);

  const handleUpdateSet = React.useCallback(
    (setId: string, _exerciseId: string, updates: any) => {
      actions.updateSetLocal(setId, updates);
      actions.commitDraft();
    },
    [actions]
  );

  // ---- Loading / empty states
  if (state.loading) {
    return (
      <YStack flex={1} padding="$4" justifyContent="center" alignItems="center">
        <Paragraph>Loading…</Paragraph>
      </YStack>
    );
  }

  if (!payload) {
    return (
      <YStack flex={1} padding="$4" gap="$4">
        <H2>No active workout</H2>
        <Paragraph opacity={0.7}>
          If you expected a workout here, try going back and starting one again.
        </Paragraph>
        {!!state.error && <Paragraph color="$red10">{state.error}</Paragraph>}
      </YStack>
    );
  }

  // ---- Wire demo UI handlers to real actions
  return (
    <ActiveWorkoutScreenUI
      isDark={isDark}
      saving={state.saving}
      workout={workout}
      elapsedSec={elapsedSec}
      formatTime={formatTime}
      exercises={exercises}
      notes={notes}
      setNotes={setNotesAndPersist}
      pickerOpen={pickerOpen}
      setPickerOpen={setPickerOpen}
      catalog={catalog as any} // contains {source} too, which is fine
      loadCatalog={loadCatalog}
      handleCancel={() => router.back()}
      handleFinish={async () => {
        await actions.finishWorkout();
        router.back();
      }}
      handleDeleteExercise={(id) => {
        actions.deleteExercise(id);
        actions.commitDraft();
      }}
      handleAddExercise={async (e: any) => {
        await actions.addExercise({
          source: e.source, // comes from catalog rows
          id: e.id,
          name: e.name,
          category: e.category ?? null,
        });
        setPickerOpen(false);
        actions.commitDraft();
      }}
      handleAddSet={async (exerciseId) => {
        await actions.addSet(exerciseId);
        actions.commitDraft();
      }}
      handleDeleteSet={async (setId) => {
        await actions.deleteSet(setId);
        actions.commitDraft();
      }}
      handleUpdateSet={handleUpdateSet}
    />
  );
}
