import { workoutLocalRepo } from "@/repos/workout.local.repo";
import {
  LocalWorkoutHistorySummaryRow,
  workoutMetricsLocalRepo,
} from "@/repos/workoutMetrics.local.repo";

export type HistoryWorkoutTile = {
  workoutId: string;
  title: string;

  startedAt: string;
  endedAt: string | null;
  durationSec: number | null;

  exerciseCount: number;
  setCount: number;
  repCount: number;

  totalWeight: number;
  maxWeight: number | null;
  avgRpe: number | null;

  // handy for UI logic
  status: string;
  templateId: string | null;
  hasNotes: boolean;
};

export type WorkoutDetails = {
  id: string;
  title: string;

  startedAt: string;
  endedAt: string | null;
  durationSec: number | null;

  totalWeight: number;
  setCount: number;
  repCount: number;
  exerciseCount: number;

  notes: string | null;

  exercises: Array<{
    id: string;
    name: string;
    category: string | null;
    notes: string | null;
    sets: Array<{
      id: string;
      order: number; // 1-based for display
      isCompleted: boolean;
      setType: string;
      weight: number | null;
      weightUnit: string | null;
      reps: number | null;
      rpe: number | null;
    }>;
  }>;
};

class HistoryService {
  private detailsCache = new Map<string, WorkoutDetails>();

  async getWorkoutHistoryTiles(
    athleteId: string,
    opts?: { limit?: number; offset?: number }
  ): Promise<HistoryWorkoutTile[]> {
    const rows = await workoutMetricsLocalRepo.listHistorySummariesByAthlete(
      athleteId,
      {
        limit: opts?.limit ?? 50,
        offset: opts?.offset ?? 0,
        statuses: ["completed"], // history defaults
      }
    );

    return rows.map(this.toTile);
  }

  private toTile(row: LocalWorkoutHistorySummaryRow): HistoryWorkoutTile {
    return {
      workoutId: row.workout_id,
      title: row.title_snapshot,

      startedAt: row.started_at,
      endedAt: row.ended_at,
      durationSec: row.duration_sec,

      exerciseCount: row.exercise_count,
      setCount: row.set_count_completed ?? row.set_count_total, // choose what you want shown
      repCount: row.rep_count_total,

      totalWeight: row.total_weight,
      maxWeight: row.max_weight,
      avgRpe: row.avg_rpe,

      status: row.status,
      templateId: row.template_id,
      hasNotes: row.has_notes === 1,
    };
  }

  async getWorkoutDetails(workoutId: string): Promise<WorkoutDetails | null> {
    const cached = this.detailsCache.get(workoutId);
    if (cached) return cached;

    const raw = await workoutLocalRepo.getRawByWorkoutId(workoutId);
    if (!raw) return null;

    const setsByExercise = new Map<string, typeof raw.sets>();
    for (const s of raw.sets) {
      const arr = setsByExercise.get(s.workout_exercise_id) ?? [];
      arr.push(s);
      setsByExercise.set(s.workout_exercise_id, arr);
    }

    const details: WorkoutDetails = {
      id: raw.workout.id,
      title: raw.workout.title_snapshot,

      startedAt: raw.workout.started_at,
      endedAt: raw.workout.ended_at,
      durationSec: raw.workout.duration_sec,

      totalWeight: raw.metrics?.total_weight ?? 0,
      setCount:
        raw.metrics?.set_count_completed ?? raw.metrics?.set_count_total ?? 0,
      repCount: raw.metrics?.rep_count_total ?? 0,
      exerciseCount: raw.metrics?.exercise_count ?? raw.exercises.length,

      notes: raw.workout.notes,

      exercises: raw.exercises.map((e) => {
        const sets = (setsByExercise.get(e.id) ?? []).map((s) => ({
          id: s.id,
          order: (s.order_index ?? 0) + 1,
          isCompleted: s.is_completed === 1,
          setType: s.set_type,
          weight: s.weight ?? null,
          weightUnit: s.weight_unit ?? null,
          reps: s.reps ?? null,
          rpe: s.rpe ?? null,
        }));

        return {
          id: e.id,
          name: e.name_snapshot,
          category: e.category_snapshot ?? null,
          notes: e.notes ?? null,
          sets,
        };
      }),
    };

    this.detailsCache.set(workoutId, details);
    return details;
  }

  clearWorkoutDetailsCache(workoutId?: string) {
    if (workoutId) this.detailsCache.delete(workoutId);
    else this.detailsCache.clear();
  }
}

export const historyService = new HistoryService();
