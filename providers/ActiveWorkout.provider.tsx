// providers/ActiveWorkout.provider.tsx
import { getDb } from "@/lib/db";
import { supabase } from "@/lib/supabase";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { exerciseCatalogService } from "@/services/exerciseCatalog.service";
import { syncService } from "@/services/sync.service";

import { workoutSaveService } from "@/services/workoutSave.service";
import { workoutSessionService } from "@/services/workoutSession.service";

import type { ExerciseSource } from "@/repos/workoutExercises.local.repo";

type ActiveWorkoutPayload = {
  title_snapshot: string;
  notes: string | null;
  started_at: string;
  exercises: Array<{
    workout_exercise_id: string;
    exercise_source: ExerciseSource | null;
    exercise_id: string | null;
    name_snapshot: string;
    category_snapshot: string | null;
    sets: Array<{
      set_id: string;
      set_number: number; // 1-based for UI
      weight: number | null;
      reps: number | null;
      rpe: number | null;
      completed: boolean;
    }>;
  }>;
};

type ActiveWorkoutState = {
  userId: string | null;
  workoutId: string | null;
  payload: ActiveWorkoutPayload | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
};

type ActiveWorkoutActions = {
  ensureCatalogReady(): Promise<void>;

  startWorkout(title?: string): Promise<string>;
  loadWorkout(id: string): Promise<void>;
  clearActive(): void;

  addExercise(ex: {
    source: "global" | "user";
    id: string;
    name: string;
    category?: string | null;
  }): Promise<void>;

  deleteExercise(workoutExerciseId: string): Promise<void>;

  addSet(workoutExerciseId: string): Promise<void>;
  deleteSet(setId: string): Promise<void>;

  updateSetLocal(
    setId: string,
    _workoutExerciseId: string,
    updates: {
      weight?: number | null;
      reps?: number | null;
      rpe?: number | null;
      completed?: boolean;
    }
  ): void;

  commitDraft(): Promise<void>;

  updateNotesLocal(text: string): void;
  finishWorkout(): Promise<void>;
};

const Ctx = createContext<{
  state: ActiveWorkoutState;
  actions: ActiveWorkoutActions;
} | null>(null);

async function getAuthedUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

/**
 * Build the UI payload from normalized local tables.
 * Soft delete rule: only rows with deleted_at IS NULL are included.
 */
async function buildPayloadFromDb(
  workoutId: string
): Promise<ActiveWorkoutPayload | null> {
  const db = await getDb();

  const workout = await db.getFirstAsync<{
    id: string;
    title_snapshot: string;
    notes: string | null;
    started_at: string;
    deleted_at: string | null;
  }>(
    `SELECT id, title_snapshot, notes, started_at, deleted_at FROM workouts_local WHERE id = ? LIMIT 1`,
    [workoutId]
  );

  if (!workout || workout.deleted_at) return null;

  const exercises = await db.getAllAsync<{
    id: string;
    exercise_source: ExerciseSource | null;
    exercise_id: string | null;
    name_snapshot: string;
    category_snapshot: string | null;
    order_index: number;
  }>(
    `
    SELECT id, exercise_source, exercise_id, name_snapshot, category_snapshot, order_index
    FROM workout_exercises_local
    WHERE workout_id = ? AND deleted_at IS NULL
    ORDER BY order_index ASC
    `,
    [workoutId]
  );

  const exerciseIds = exercises.map((e) => e.id);

  let sets: Array<{
    id: string;
    workout_exercise_id: string;
    order_index: number;
    reps: number | null;
    weight: number | null;
    rpe: number | null;
    is_completed: 0 | 1;
  }> = [];

  if (exerciseIds.length > 0) {
    const placeholders = exerciseIds.map(() => "?").join(",");
    sets = await db.getAllAsync(
      `
      SELECT id, workout_exercise_id, order_index, reps, weight, rpe, is_completed
      FROM workout_sets_local
      WHERE deleted_at IS NULL AND workout_exercise_id IN (${placeholders})
      ORDER BY workout_exercise_id ASC, order_index ASC
      `,
      exerciseIds
    );
  }

  const setsByExercise = new Map<string, typeof sets>();
  for (const s of sets) {
    const arr = setsByExercise.get(s.workout_exercise_id) ?? [];
    arr.push(s);
    setsByExercise.set(s.workout_exercise_id, arr);
  }

  return {
    title_snapshot: workout.title_snapshot ?? "Workout",
    notes: workout.notes ?? null,
    started_at: workout.started_at,
    exercises: exercises.map((ex) => {
      const exSets = setsByExercise.get(ex.id) ?? [];
      return {
        workout_exercise_id: ex.id,
        exercise_source: ex.exercise_source ?? null,
        exercise_id: ex.exercise_id ?? null,
        name_snapshot: ex.name_snapshot,
        category_snapshot: ex.category_snapshot ?? null,
        sets: exSets.map((s, idx) => ({
          set_id: s.id,
          set_number: idx + 1,
          weight: s.weight ?? null,
          reps: s.reps ?? null,
          rpe: s.rpe ?? null,
          completed: s.is_completed === 1,
        })),
      };
    }),
  };
}

export function ActiveWorkoutProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<ActiveWorkoutState>({
    userId: null,
    workoutId: null,
    payload: null,
    loading: true,
    saving: false,
    error: null,
  });

  const notesDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setSaving = (saving: boolean) => setState((s) => ({ ...s, saving }));
  const setError = (error: string | null) => setState((s) => ({ ...s, error }));

  useEffect(() => {
    (async () => {
      const uid = await getAuthedUserId();
      setState((s) => ({ ...s, userId: uid, loading: false }));
      await exerciseCatalogService.ensureSeeded();
    })();
  }, []);

  const ensureCatalogReady = useCallback(async () => {
    await exerciseCatalogService.ensureSeeded();
  }, []);

  const refreshFromDb = useCallback(async (workoutId: string) => {
    const payload = await buildPayloadFromDb(workoutId);
    setState((s) => ({ ...s, payload }));
  }, []);

  const loadWorkout = useCallback(
    async (id: string) => {
      setSaving(true);
      setError(null);
      try {
        const uid = state.userId ?? (await getAuthedUserId());
        if (!uid) throw new Error("Not signed in");

        const payload = await buildPayloadFromDb(id);
        if (!payload) throw new Error("Workout not found locally");

        setState((s) => ({ ...s, workoutId: id, payload, userId: uid }));
      } catch (e: any) {
        setError(e?.message ?? "Failed to load workout");
      } finally {
        setSaving(false);
      }
    },
    [state.userId]
  );

  const startWorkout = useCallback(
    async (title?: string) => {
      setSaving(true);
      setError(null);
      try {
        const uid = state.userId ?? (await getAuthedUserId());
        if (!uid) throw new Error("Not signed in");

        const id = await workoutSessionService.createSession({
          athleteId: uid,
          title: title?.trim() || "Workout",
          templateId: null,
        });

        const payload = await buildPayloadFromDb(id);
        setState((s) => ({ ...s, workoutId: id, payload, userId: uid }));
        return id;
      } catch (e: any) {
        setError(e?.message ?? "Failed to start workout");
        throw e;
      } finally {
        setSaving(false);
      }
    },
    [state.userId]
  );

  const clearActive = useCallback(() => {
    setState((s) => ({ ...s, workoutId: null, payload: null, error: null }));
  }, []);

  /**
   * "Draft commit" in the new model:
   * you already wrote to local tables; this is just a cheap refresh to keep UI consistent.
   */
  const commitDraft = useCallback(async () => {
    const workoutId = state.workoutId;
    if (!workoutId) return;
    try {
      await refreshFromDb(workoutId);
    } catch {
      // ignore refresh failures; local writes are already committed
    }
  }, [state.workoutId, refreshFromDb]);

  const addExercise = useCallback(
    async (ex: {
      source: "global" | "user";
      id: string;
      name: string;
      category?: string | null;
    }) => {
      const workoutId = state.workoutId;
      if (!workoutId) return;

      setError(null);
      await workoutSessionService.addExercise({
        workoutId,
        exerciseSource: ex.source,
        exerciseId: ex.id,
        nameSnapshot: ex.name,
        categorySnapshot: ex.category ?? null,
        addDefaultSet: true,
      });

      await refreshFromDb(workoutId);
    },
    [state.workoutId, refreshFromDb]
  );

  const deleteExercise = useCallback(
    async (workoutExerciseId: string) => {
      const workoutId = state.workoutId;
      if (!workoutId) return;

      setError(null);
      await workoutSessionService.softDeleteExercise(workoutExerciseId);
      await refreshFromDb(workoutId);
    },
    [state.workoutId, refreshFromDb]
  );

  const addSet = useCallback(
    async (workoutExerciseId: string) => {
      const workoutId = state.workoutId;
      if (!workoutId) return;

      setError(null);
      await workoutSessionService.addSet({
        workoutExerciseId,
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

      await refreshFromDb(workoutId);
    },
    [state.workoutId, refreshFromDb]
  );

  const deleteSet = useCallback(
    async (setId: string) => {
      const workoutId = state.workoutId;
      if (!workoutId) return;

      setError(null);
      await workoutSessionService.softDeleteSet(setId);
      await refreshFromDb(workoutId);
    },
    [state.workoutId, refreshFromDb]
  );

  const updateSetLocal = useCallback(
    (setId: string, _workoutExerciseId: string, updates: any) => {
      const workoutId = state.workoutId;
      const payload = state.payload;
      if (!workoutId || !payload) return;

      // optimistic UI update
      const next: ActiveWorkoutPayload = {
        ...payload,
        exercises: payload.exercises.map((ex) => ({
          ...ex,
          sets: ex.sets.map((s) => {
            if (s.set_id !== setId) return s;
            return {
              ...s,
              weight: "weight" in updates ? updates.weight : s.weight,
              reps: "reps" in updates ? updates.reps : s.reps,
              rpe: "rpe" in updates ? updates.rpe : s.rpe,
              completed:
                "completed" in updates ? !!updates.completed : s.completed,
            };
          }),
        })),
      };
      setState((s) => ({ ...s, payload: next }));

      // persist to local tables (don’t await; keep UI snappy)
      void workoutSessionService.updateSet(setId, {
        weight: "weight" in updates ? updates.weight : undefined,
        reps: "reps" in updates ? updates.reps : undefined,
        rpe: "rpe" in updates ? updates.rpe : undefined,
        is_completed:
          typeof updates?.completed === "boolean"
            ? updates.completed
              ? 1
              : 0
            : undefined,
      } as any);
    },
    [state.workoutId, state.payload]
  );

  const updateNotesLocal = useCallback(
    (text: string) => {
      const workoutId = state.workoutId;
      const payload = state.payload;
      if (!workoutId || !payload) return;

      // optimistic UI update
      setState((s) => ({
        ...s,
        payload: s.payload ? { ...s.payload, notes: text } : s.payload,
      }));

      if (notesDebounceRef.current) clearTimeout(notesDebounceRef.current);
      notesDebounceRef.current = setTimeout(() => {
        void workoutSessionService.updateWorkoutNotes(workoutId, text || null);
      }, 600);
    },
    [state.workoutId, state.payload]
  );

  const finishWorkout = useCallback(async () => {
    const workoutId = state.workoutId;
    const uid = state.userId;
    if (!uid || !workoutId) return;

    setSaving(true);
    setError(null);
    try {
      // finalize + compute metrics + enqueue outbox job
      await workoutSaveService.saveWorkout(workoutId);

      // try immediate upload if online
      await syncService.kick();

      clearActive();
    } catch (e: any) {
      setError(e?.message ?? "Failed to finish workout");
      throw e;
    } finally {
      setSaving(false);
    }
  }, [state.workoutId, state.userId, clearActive]);

  const value = useMemo(
    () => ({
      state,
      actions: {
        ensureCatalogReady,
        startWorkout,
        loadWorkout,
        clearActive,
        addExercise,
        deleteExercise,
        addSet,
        deleteSet,
        updateSetLocal,
        commitDraft,
        updateNotesLocal,
        finishWorkout,
      },
    }),
    [
      state,
      ensureCatalogReady,
      startWorkout,
      loadWorkout,
      clearActive,
      addExercise,
      deleteExercise,
      addSet,
      deleteSet,
      updateSetLocal,
      commitDraft,
      updateNotesLocal,
      finishWorkout,
    ]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useActiveWorkout() {
  const v = useContext(Ctx);
  if (!v)
    throw new Error(
      "useActiveWorkout must be used within ActiveWorkoutProvider"
    );
  return v;
}
