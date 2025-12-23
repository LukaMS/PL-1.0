export type ExerciseSource = "global" | "user";

export type ExerciseRef = {
  source: ExerciseSource;
  id: string; // uuid
};

export type WorkoutSet = {
  set_id: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rpe: number | null;
  completed: boolean;
  created_at?: string;
  completed_at?: string | null;
};

export type WorkoutExercise = {
  workout_exercise_id: string;
  exercise_ref: ExerciseRef;
  name_snapshot: string;
  category_snapshot: string | null;
  order: number;
  sets: WorkoutSet[];
  notes?: string | null;
};

export type WorkoutLogStatus =
  | "draft"
  | "in_progress"
  | "completed"
  | "cancelled";

export type WorkoutLogPayload = {
  title_snapshot: string;
  template_id?: string | null;
  notes?: string | null;
  started_at: string; // ISO
  exercises: WorkoutExercise[];
};

export type WorkoutAnalytics = {
  exercise_count: number;
  set_count_total: number;
  set_count_completed: number;
  rep_count_total: number;
  total_volume: number;
  max_weight: number | null;
  avg_rpe: number | null;
  volume_by_category: Record<string, number>;
  sets_by_category: Record<string, number>;
  has_notes: boolean;
};
