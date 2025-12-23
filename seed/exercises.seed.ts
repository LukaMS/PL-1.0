// seed/exercises.seed.ts
export type SeedExercise = {
  id: string; // keep stable UUIDs if you want; can be any unique string
  name: string;
  category?: string | null;
  description?: string | null;
};

export const EXERCISE_SEED: SeedExercise[] = [
  { id: "seed-squat", name: "Back Squat", category: "legs" },
  { id: "seed-bench", name: "Bench Press", category: "chest" },
  { id: "seed-deadlift", name: "Deadlift", category: "back" },
  { id: "seed-ohp", name: "Overhead Press", category: "shoulders" },
  { id: "seed-row", name: "Barbell Row", category: "back" },
  { id: "seed-latpulldown", name: "Lat Pulldown", category: "back" },
  { id: "seed-rdl", name: "Romanian Deadlift", category: "legs" },
  { id: "seed-legpress", name: "Leg Press", category: "legs" },
];
