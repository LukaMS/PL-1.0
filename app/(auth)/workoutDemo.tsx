import { ActiveWorkoutScreenUI } from "@/components/athlete/Workout/ActiveWorkoutScreen";
import React, { useMemo, useState } from "react";
import { useColorScheme } from "react-native";

// UI-only demo types (matches shape you already use)
type Exercise = {
  id: string;
  name: string;
  category: string;
  description?: string;
};
type ExerciseSet = {
  id: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rpe: number | null;
  completed?: boolean;
};
type WorkoutExerciseWithDetails = {
  id: string;
  exercise: Exercise;
  sets: ExerciseSet[];
};
type WorkoutWithDetails = { id: string; name: string };

const uid = () => Math.random().toString(36).slice(2);

export default function ActiveWorkoutDemoRoute() {
  const scheme = useColorScheme();
  const isDark = scheme === "light";

  const workout: WorkoutWithDetails = { id: "w1", name: "Lower — Strength" };

  const catalog: Exercise[] = useMemo(
    () => [
      { id: "e1", name: "Back Squat", category: "legs" },
      { id: "e2", name: "Bench Press", category: "chest" },
      { id: "e3", name: "Deadlift", category: "back" },
      { id: "e4", name: "RDL", category: "legs" },
      { id: "e5", name: "Lat Pulldown", category: "back" },
      { id: "e6", name: "Shoulder Press", category: "shoulders" },
    ],
    []
  );

  const [saving, setSaving] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(12 * 60 + 34);
  const [notes, setNotes] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  const [exercises, setExercises] = useState<WorkoutExerciseWithDetails[]>([
    {
      id: "we1",
      exercise: { id: "e1", name: "Back Squat", category: "legs" },
      sets: [
        {
          id: "s1",
          set_number: 1,
          weight: 225,
          reps: 5,
          rpe: 7.5,
          completed: true,
        },
        {
          id: "s2",
          set_number: 2,
          weight: 245,
          reps: 5,
          rpe: 8,
          completed: false,
        },
        {
          id: "s3",
          set_number: 3,
          weight: 255,
          reps: 4,
          rpe: 8.5,
          completed: false,
        },
      ],
    },
    {
      id: "we2",
      exercise: { id: "e2", name: "Bench Press", category: "chest" },
      sets: [
        {
          id: "b1",
          set_number: 1,
          weight: 185,
          reps: 6,
          rpe: 7,
          completed: true,
        },
        {
          id: "b2",
          set_number: 2,
          weight: 195,
          reps: 5,
          rpe: 8,
          completed: false,
        },
      ],
    },
  ]);

  const formatTime = (n: number) => {
    const m = Math.floor(n / 60);
    const s = n % 60;
    const mm = String(m).padStart(2, "0");
    const ss = String(s).padStart(2, "0");
    return `${mm}:${ss}`;
  };

  // UI-only handlers
  const handleCancel = () => {
    // in real app: confirm + discard
  };

  const handleFinish = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 700));
    setSaving(false);
  };

  const handleDeleteExercise = (exerciseId: string) => {
    setExercises((prev) => prev.filter((x) => x.id !== exerciseId));
  };

  const handleAddExercise = async (e: Exercise) => {
    setExercises((prev) => [
      ...prev,
      {
        id: uid(),
        exercise: e,
        sets: [
          {
            id: uid(),
            set_number: 1,
            weight: null,
            reps: null,
            rpe: null,
            completed: false,
          },
        ],
      },
    ]);
    setPickerOpen(false);
  };

  const renumberSets = (sets: ExerciseSet[]) =>
    sets
      .slice()
      .sort((a, b) => (a.set_number ?? 0) - (b.set_number ?? 0))
      .map((s, i) => ({ ...s, set_number: i + 1 }));

  const handleAddSet = async (workoutExerciseId: string) => {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== workoutExerciseId) return ex;

        const base = renumberSets(ex.sets);
        const nextNum = base.length + 1;

        return {
          ...ex,
          sets: [
            ...base,
            {
              id: uid(),
              set_number: nextNum,
              weight: null,
              reps: null,
              rpe: null,
              completed: false,
            },
          ],
        };
      })
    );
  };

  const handleDeleteSet = async (setId: string, workoutExerciseId: string) => {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== workoutExerciseId) return ex;

        const nextSets = renumberSets(ex.sets.filter((s) => s.id !== setId));
        return { ...ex, sets: nextSets };
      })
    );
  };

  const handleUpdateSet = async (
    setId: string,
    workoutExerciseId: string,
    updates: Partial<ExerciseSet>
  ) => {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== workoutExerciseId) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...updates } : s)),
        };
      })
    );
  };

  const loadCatalog = async () => {};

  return (
    <ActiveWorkoutScreenUI
      isDark={isDark}
      saving={saving}
      workout={workout}
      elapsedSec={elapsedSec}
      formatTime={formatTime}
      exercises={exercises}
      notes={notes}
      setNotes={setNotes}
      pickerOpen={pickerOpen}
      setPickerOpen={setPickerOpen}
      catalog={catalog}
      loadCatalog={loadCatalog}
      handleCancel={handleCancel}
      handleFinish={handleFinish}
      handleDeleteExercise={handleDeleteExercise}
      handleAddExercise={handleAddExercise}
      handleAddSet={handleAddSet}
      handleDeleteSet={handleDeleteSet}
      handleUpdateSet={handleUpdateSet}
    />
  );
}
