// providers/activeWorkout.provider.tsx
import { supabase } from "@/lib/supabase";
import { workoutLogLocalRepo } from "@/repos/workoutLog.local.repo";
import { exerciseCatalogService } from "@/services/exerciseCatalog.service";
import { workoutLogService } from "@/services/workoutLog.service";
import type { WorkoutLogPayload } from "@/types/workout.types";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

// Adjust this import depending on how you export syncService
import { syncService } from "@/services/sync.service";

type ActiveWorkoutState = {
  userId: string | null;
  workoutLogId: string | null;
  payload: WorkoutLogPayload | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
};

type ActiveWorkoutActions = {
  ensureCatalogReady(): Promise<void>;

  startWorkout(title?: string): Promise<string>; // returns log id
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

  updateSetLocal(setId: string, updates: any): void; // immediate UI
  commitDraft(): Promise<void>; // call on blur/end-editing

  updateNotesLocal(text: string): void; // immediate UI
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

export function ActiveWorkoutProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<ActiveWorkoutState>({
    userId: null,
    workoutLogId: null,
    payload: null,
    loading: true,
    saving: false,
    error: null,
  });

  const notesDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      const uid = await getAuthedUserId();
      setState((s) => ({ ...s, userId: uid, loading: false }));
      // seed catalog once per app launch
      await exerciseCatalogService.ensureSeeded();
    })();
  }, []);

  const ensureCatalogReady = useCallback(async () => {
    await exerciseCatalogService.ensureSeeded();
  }, []);

  const setSaving = (saving: boolean) => setState((s) => ({ ...s, saving }));
  const setError = (error: string | null) => setState((s) => ({ ...s, error }));

  const loadWorkout = useCallback(
    async (id: string) => {
      setSaving(true);
      setError(null);
      try {
        const uid = state.userId ?? (await getAuthedUserId());
        if (!uid) throw new Error("Not signed in");

        const row = await workoutLogLocalRepo.getById(id);
        if (!row) throw new Error("Workout not found locally");

        const payload = JSON.parse(row.payload_json) as WorkoutLogPayload;
        setState((s) => ({ ...s, workoutLogId: id, payload, userId: uid }));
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

        const { id, payload } = await workoutLogService.startWorkout({
          athleteId: uid,
          titleSnapshot: title?.trim() || "Workout",
          templateId: null,
        });

        setState((s) => ({ ...s, workoutLogId: id, payload, userId: uid }));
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
    setState((s) => ({ ...s, workoutLogId: null, payload: null, error: null }));
  }, []);

  const commitDraft = useCallback(async () => {
    const uid = state.userId;
    const id = state.workoutLogId;
    const payload = state.payload;
    if (!uid || !id || !payload) return;

    setSaving(true);
    setError(null);
    try {
      await workoutLogService.saveDraft({
        workoutLogId: id,
        athleteId: uid,
        payload,
        status: "in_progress",
      });
    } catch (e: any) {
      setError(e?.message ?? "Failed to save draft");
    } finally {
      setSaving(false);
    }
  }, [state.userId, state.workoutLogId, state.payload]);

  const addExercise = useCallback(
    async (ex: {
      source: "global" | "user";
      id: string;
      name: string;
      category?: string | null;
    }) => {
      const payload = state.payload;
      if (!payload) return;

      const next = workoutLogService.addExercise(payload, {
        ref: { source: ex.source, id: ex.id },
        name: ex.name,
        category: ex.category ?? null,
      });

      setState((s) => ({ ...s, payload: next }));

      // meaningful event → persist
      await (async () => {
        await new Promise((r) => setTimeout(r, 0));
        await commitDraft();
      })();
    },
    [state.payload, commitDraft]
  );

  const deleteExercise = useCallback(
    async (workoutExerciseId: string) => {
      const payload = state.payload;
      if (!payload) return;

      const next = workoutLogService.deleteExercise(payload, workoutExerciseId);
      setState((s) => ({ ...s, payload: next }));

      await new Promise((r) => setTimeout(r, 0));
      await commitDraft();
    },
    [state.payload, commitDraft]
  );

  const addSet = useCallback(
    async (workoutExerciseId: string) => {
      const payload = state.payload;
      if (!payload) return;

      const next = workoutLogService.addSet(payload, workoutExerciseId);
      setState((s) => ({ ...s, payload: next }));

      await new Promise((r) => setTimeout(r, 0));
      await commitDraft();
    },
    [state.payload, commitDraft]
  );

  const deleteSet = useCallback(
    async (setId: string) => {
      const payload = state.payload;
      if (!payload) return;

      const next = workoutLogService.deleteSet(payload, setId);
      setState((s) => ({ ...s, payload: next }));

      await new Promise((r) => setTimeout(r, 0));
      await commitDraft();
    },
    [state.payload, commitDraft]
  );

  const updateSetLocal = useCallback(
    (setId: string, updates: any) => {
      const payload = state.payload;
      if (!payload) return;

      const next = workoutLogService.updateSet(payload, setId, updates);
      setState((s) => ({ ...s, payload: next }));

      // toggle complete is a "meaningful event" → commit immediately
      if (typeof updates?.completed === "boolean") {
        void commitDraft();
      }
    },
    [state.payload, commitDraft]
  );

  const updateNotesLocal = useCallback(
    (text: string) => {
      const payload = state.payload;
      if (!payload) return;

      const next = workoutLogService.updateNotes(payload, text);
      setState((s) => ({ ...s, payload: next }));

      // debounce notes persistence
      if (notesDebounceRef.current) clearTimeout(notesDebounceRef.current);
      notesDebounceRef.current = setTimeout(() => {
        void commitDraft();
      }, 600);
    },
    [state.payload, commitDraft]
  );

  const finishWorkout = useCallback(async () => {
    const uid = state.userId;
    const id = state.workoutLogId;
    const payload = state.payload;
    if (!uid || !id || !payload) return;

    setSaving(true);
    setError(null);
    try {
      await workoutLogService.finishWorkout({
        workoutLogId: id,
        athleteId: uid,
        payload,
      });

      // kick sync (optional but recommended)
      await syncService.kick();

      clearActive();
    } catch (e: any) {
      setError(e?.message ?? "Failed to finish workout");
      throw e;
    } finally {
      setSaving(false);
    }
  }, [state.userId, state.workoutLogId, state.payload, clearActive]);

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
