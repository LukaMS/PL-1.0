import { useLocalSearchParams, useRouter } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import { H2, Paragraph, YStack } from "tamagui";

import { ActiveWorkoutScreenUI } from "@/components/athlete/Workout/ActiveWorkoutScreen";
import { exerciseCatalogService } from "@/services/exerciseCatalog.service";

import { workoutLocalRepo } from "@/repos/workout.local.repo";
import { workoutExerciseLocalRepo } from "@/repos/workoutExercises.local.repo";
import { workoutSetLocalRepo } from "@/repos/workoutSets.local.repo";

import { workoutSaveService } from "@/services/workoutSave.service";
import { workoutSessionService } from "@/services/workoutSession.service";

type CatalogRow = {
  id: string;
  source: "global" | "user" | string;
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

function parseStartMs(startedAt: string | null | undefined) {
  if (!startedAt) return Date.now();
  const ms = Date.parse(startedAt);
  return Number.isNaN(ms) ? Date.now() : ms;
}

function groupSetsByExerciseId(
  sets: Array<{
    workout_exercise_id: string;
  }>
) {
  const map: Record<string, any[]> = {};
  for (const s of sets) {
    const k = s.workout_exercise_id;
    if (!map[k]) map[k] = [];
    map[k].push(s);
  }
  return map;
}

export default function ActiveWorkoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();

  const scheme = useColorScheme();
  const isDark = scheme === "dark";

  const workoutId = params.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [workoutRow, setWorkoutRow] = useState<any | null>(null);
  const [exerciseRows, setExerciseRows] = useState<any[]>([]);
  const [setsByExerciseId, setSetsByExerciseId] = useState<
    Record<string, any[]>
  >({});

  // timer
  const startMsRef = useRef<number>(Date.now());
  const [elapsedSec, setElapsedSec] = useState(0);

  // notes (debounced local write)
  const [notes, setNotes] = useState("");
  const notesDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // picker/catalog
  const [pickerOpen, setPickerOpen] = useState(false);
  const [catalog, setCatalog] = useState<CatalogRow[]>([]);

  const loadCatalog = async () => {
    const rows = await exerciseCatalogService.search({ query: "", limit: 500 });
    setCatalog(rows as any);
  };

  const refreshWorkoutTree = useCallback(
    async (id: string) => {
      const w = await workoutLocalRepo.getById(id);
      if (!w) {
        setWorkoutRow(null);
        setExerciseRows([]);
        setSetsByExerciseId({});
        return;
      }

      const ex = await workoutExerciseLocalRepo.listByWorkoutId(id);
      const exIds = ex.map((e: any) => e.id);

      const sets =
        exIds.length > 0
          ? await workoutSetLocalRepo.listByWorkoutExerciseIds(exIds)
          : [];

      const grouped = groupSetsByExerciseId(sets);

      setWorkoutRow(w);
      setExerciseRows(ex);
      setSetsByExerciseId(grouped);

      // sync notes draft -> UI state
      setNotes(w.notes ?? "");

      // timer baseline
      startMsRef.current = parseStartMs(w.started_at);
    },
    [setWorkoutRow, setExerciseRows, setSetsByExerciseId]
  );

  // initial load
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError(null);

        if (!workoutId) {
          setWorkoutRow(null);
          setLoading(false);
          return;
        }

        await refreshWorkoutTree(workoutId);
      } catch (e: any) {
        setError(e?.message ?? "Failed to load workout");
      } finally {
        setLoading(false);
      }
    })();
  }, [workoutId, refreshWorkoutTree]);

  // timer tick
  useEffect(() => {
    if (!workoutRow) return;

    const tick = () => {
      const start = startMsRef.current ?? Date.now();
      const diff = Math.max(0, Math.floor((Date.now() - start) / 1000));
      setElapsedSec(diff);
    };

    tick();
    const intervalId = setInterval(tick, 1000);
    return () => clearInterval(intervalId);
  }, [workoutRow?.id]);

  // map db rows -> UI shape (keep same UI component)
  const workout = useMemo(() => {
    if (!workoutRow) return null;
    return {
      id: workoutRow.id,
      name: workoutRow.title_snapshot ?? "Active Workout",
    };
  }, [workoutRow]);

  const exercises = useMemo(() => {
    return exerciseRows.map((ex: any) => {
      const sets = (setsByExerciseId[ex.id] ?? []).slice().sort((a, b) => {
        return (a.order_index ?? 0) - (b.order_index ?? 0);
      });

      return {
        id: ex.id,
        exercise: {
          id: ex.exercise_id ?? ex.id,
          name: ex.name_snapshot,
          category: ex.category_snapshot ?? "uncategorized",
        },
        sets: sets.map((s: any) => ({
          id: s.id,
          set_number: (s.order_index ?? 0) + 1,
          weight: s.weight ?? null,
          reps: s.reps ?? null,
          rpe: s.rpe ?? null,
          completed: !!s.is_completed,
        })),
      };
    });
  }, [exerciseRows, setsByExerciseId]);

  // notes handling (local write + small debounce to avoid hammering)
  const setNotesAndPersist = (t: string) => {
    setNotes(t);

    if (!workoutId) return;

    if (notesDebounceRef.current) clearTimeout(notesDebounceRef.current);
    notesDebounceRef.current = setTimeout(() => {
      // fire and forget; UI stays snappy
      workoutSessionService.updateWorkoutNotes(workoutId, t).catch(() => {});
      // refresh workout row to reflect any repo-level touch
      refreshWorkoutTree(workoutId).catch(() => {});
    }, 400);
  };

  const handleUpdateSet = useCallback(
    (setId: string, _exerciseId: string, updates: any) => {
      // Optimistically update local UI state first
      setSetsByExerciseId((prev) => {
        const next = { ...prev };
        for (const exId of Object.keys(next)) {
          const arr = next[exId];
          const idx = arr.findIndex((x: any) => x.id === setId);
          if (idx >= 0) {
            next[exId] = arr.map((x: any, i: number) => {
              if (i !== idx) return x;
              return {
                ...x,
                weight: updates.weight ?? x.weight,
                reps: updates.reps ?? x.reps,
                rpe: updates.rpe ?? x.rpe,
                is_completed:
                  typeof updates.completed === "boolean"
                    ? updates.completed
                      ? 1
                      : 0
                    : x.is_completed,
              };
            });
            break;
          }
        }
        return next;
      });

      // Persist to SQLite
      workoutSessionService
        .updateSet(setId, {
          ...(updates.weight !== undefined ? { weight: updates.weight } : {}),
          ...(updates.reps !== undefined ? { reps: updates.reps } : {}),
          ...(updates.rpe !== undefined ? { rpe: updates.rpe } : {}),
          ...(typeof updates.completed === "boolean"
            ? { is_completed: updates.completed ? 1 : 0 }
            : {}),
        } as any)
        .catch(() => {});
    },
    []
  );

  // ---- Loading / empty states
  if (loading) {
    return (
      <YStack flex={1} padding="$4" justifyContent="center" alignItems="center">
        <Paragraph>Loading…</Paragraph>
      </YStack>
    );
  }

  if (!workoutId || !workoutRow) {
    return (
      <YStack flex={1} padding="$4" gap="$4">
        <H2>No active workout</H2>
        <Paragraph opacity={0.7}>
          If you expected a workout here, try going back and starting one again.
        </Paragraph>
        {!!error && <Paragraph color="$red10">{error}</Paragraph>}
      </YStack>
    );
  }

  return (
    <ActiveWorkoutScreenUI
      isDark={isDark}
      saving={saving}
      workout={workout}
      elapsedSec={elapsedSec}
      formatTime={formatTime}
      exercises={exercises}
      notes={notes}
      setNotes={setNotesAndPersist}
      pickerOpen={pickerOpen}
      setPickerOpen={setPickerOpen}
      catalog={catalog as any}
      loadCatalog={loadCatalog}
      handleCancel={() => router.back()}
      handleFinish={async () => {
        try {
          setSaving(true);
          setError(null);
          await workoutSaveService.saveWorkout(workoutRow.id);
          router.back();
        } catch (e: any) {
          setError(e?.message ?? "Failed to save workout");
        } finally {
          setSaving(false);
        }
      }}
      handleDeleteExercise={async (exerciseInstanceId) => {
        try {
          await workoutSessionService.softDeleteExercise(exerciseInstanceId);
          await refreshWorkoutTree(workoutRow.id);
        } catch (e: any) {
          setError(e?.message ?? "Failed to delete exercise");
        }
      }}
      handleAddExercise={async (e: any) => {
        try {
          await workoutSessionService.addExercise({
            workoutId: workoutRow.id,
            exerciseSource: (e.source as any) ?? null,
            exerciseId: e.id ?? null,
            nameSnapshot: e.name,
            categorySnapshot: e.category ?? null,
            equipmentSnapshot: null,
            variationSnapshot: null,
            notes: null,
            addDefaultSet: true,
          });
          setPickerOpen(false);
          await refreshWorkoutTree(workoutRow.id);
        } catch (err: any) {
          setError(err?.message ?? "Failed to add exercise");
        }
      }}
      handleAddSet={async (exerciseInstanceId) => {
        try {
          await workoutSessionService.addSet({
            workoutExerciseId: exerciseInstanceId,
            setType: "working",
            isCompleted: 0,
            reps: null,
            weight: null,
            weightUnit: null,
            rpe: null,
            rir: null,
            restSec: null,
            tempo: null,
            notes: null,
          });
          await refreshWorkoutTree(workoutRow.id);
        } catch (e: any) {
          setError(e?.message ?? "Failed to add set");
        }
      }}
      handleDeleteSet={async (setId) => {
        try {
          await workoutSessionService.softDeleteSet(setId);
          await refreshWorkoutTree(workoutRow.id);
        } catch (e: any) {
          setError(e?.message ?? "Failed to delete set");
        }
      }}
      handleUpdateSet={handleUpdateSet}
    />
  );
}
