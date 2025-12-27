// services/workoutSession.service.ts
import { getDb } from "@/lib/db";
import { workoutLocalRepo } from "@/repos/workout.local.repo";
import {
  ExerciseSource,
  LocalWorkoutExercise,
  workoutExerciseLocalRepo,
} from "@/repos/workoutExercises.local.repo";
import {
  LocalWorkoutSet,
  SetType,
  WeightUnit,
  workoutSetLocalRepo,
} from "@/repos/workoutSets.local.repo";

type Db = Awaited<ReturnType<typeof getDb>>;
type TxFn<T> = (db: Db) => Promise<T>;

function nowIso() {
  return new Date().toISOString();
}

function newId(prefix: string) {
  const g = globalThis as any;
  const uuid = g?.crypto?.randomUUID?.();
  if (uuid) return uuid;
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

/**
 * Nested-safe "transaction" using SAVEPOINT.
 * This prevents: "cannot start a transaction within a transaction"
 */
async function withTx<T>(fn: TxFn<T>): Promise<T> {
  const db = await getDb();
  const sp = `sp_${Date.now()}_${Math.random().toString(16).slice(2)}`;

  await db.execAsync(`SAVEPOINT ${sp};`);
  try {
    const res = await fn(db);
    await db.execAsync(`RELEASE SAVEPOINT ${sp};`);
    return res;
  } catch (e) {
    await db.execAsync(`ROLLBACK TO SAVEPOINT ${sp};`);
    await db.execAsync(`RELEASE SAVEPOINT ${sp};`);
    throw e;
  }
}

export class WorkoutSessionService {
  async createSession(args: {
    athleteId: string;
    title?: string;
    templateId?: string | null;
    startedAt?: string;
  }): Promise<string> {
    const id = newId("w");
    await workoutLocalRepo.upsert(
      {
        id,
        athlete_id: args.athleteId,
        status: "in_progress",
        title_snapshot: args.title ?? "Workout",
        template_id: args.templateId ?? null,
        started_at: args.startedAt ?? nowIso(),
        ended_at: null,
        duration_sec: null,
        notes: null,
      } as any,
      { source: "local" }
    );
    return id;
  }

  async updateWorkoutNotes(workoutId: string, notes: string | null) {
    await workoutLocalRepo.upsert(
      { id: workoutId, notes: notes ?? null } as any,
      {
        source: "local",
      }
    );
  }

  async addExercise(args: {
    workoutId: string;
    nameSnapshot: string;
    categorySnapshot?: string | null;
    equipmentSnapshot?: string | null;
    variationSnapshot?: string | null;
    notes?: string | null;
    exerciseSource?: ExerciseSource | null;
    exerciseId?: string | null;
    addDefaultSet?: boolean;
  }): Promise<string> {
    return await withTx(async (db) => {
      const row = await db.getFirstAsync<{ max_order: number | null }>(
        `
        SELECT MAX(order_index) AS max_order
        FROM workout_exercises_local
        WHERE workout_id = ? AND deleted_at IS NULL
        `,
        [args.workoutId]
      );
      const nextOrder = (row?.max_order ?? -1) + 1;

      const exId = newId("we");
      await workoutExerciseLocalRepo.upsert(
        {
          id: exId,
          workout_id: args.workoutId,
          exercise_source: args.exerciseSource ?? null,
          exercise_id: args.exerciseId ?? null,
          name_snapshot: args.nameSnapshot,
          category_snapshot: args.categorySnapshot ?? null,
          equipment_snapshot: args.equipmentSnapshot ?? null,
          variation_snapshot: args.variationSnapshot ?? null,
          notes: args.notes ?? null,
          order_index: nextOrder,
        } as any,
        { source: "local" }
      );

      // Touch parent workout (dirty/last_modified_at)
      await workoutLocalRepo.upsert({ id: args.workoutId } as any, {
        source: "local",
      });

      if (args.addDefaultSet ?? true) {
        await this.addSetInTx(db, {
          workoutExerciseId: exId,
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
      }

      return exId;
    });
  }

  async updateExercise(
    workoutExerciseId: string,
    patch: Partial<
      Pick<
        LocalWorkoutExercise,
        | "exercise_source"
        | "exercise_id"
        | "name_snapshot"
        | "category_snapshot"
        | "equipment_snapshot"
        | "variation_snapshot"
        | "notes"
      >
    >
  ) {
    await workoutExerciseLocalRepo.upsert(
      { id: workoutExerciseId, ...patch } as any,
      {
        source: "local",
      }
    );
  }

  async softDeleteExercise(workoutExerciseId: string) {
    const deletedAt = nowIso();

    const ex = await workoutExerciseLocalRepo.getById(workoutExerciseId);
    if (!ex) return;

    await withTx(async (db) => {
      await db.runAsync(
        `
        UPDATE workout_exercises_local
        SET deleted_at = ?, dirty = 1, sync_error = NULL,
            updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
            last_modified_at = ?
        WHERE id = ?
        `,
        [deletedAt, deletedAt, workoutExerciseId]
      );

      await db.runAsync(
        `
        UPDATE workout_sets_local
        SET deleted_at = ?, dirty = 1, sync_error = NULL,
            updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
            last_modified_at = ?
        WHERE workout_exercise_id = ?
        `,
        [deletedAt, deletedAt, workoutExerciseId]
      );
    });

    await this.reindexExercises(ex.workout_id);
  }

  async getExerciseById(id: string) {
    return await workoutExerciseLocalRepo.getById(id);
  }

  async listExercises(workoutId: string) {
    return await workoutExerciseLocalRepo.listByWorkoutId(workoutId);
  }

  async reorderExercises(workoutId: string, orderedExerciseIds: string[]) {
    await withTx(async (db) => {
      const lm = nowIso();
      for (let i = 0; i < orderedExerciseIds.length; i++) {
        await db.runAsync(
          `
          UPDATE workout_exercises_local
          SET order_index = ?, dirty = 1, sync_error = NULL,
              updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
              last_modified_at = ?
          WHERE id = ? AND workout_id = ? AND deleted_at IS NULL
          `,
          [i, lm, orderedExerciseIds[i], workoutId]
        );
      }
    });

    await workoutLocalRepo.upsert({ id: workoutId } as any, {
      source: "local",
    });
  }

  async reindexExercises(workoutId: string) {
    const exercises = await workoutExerciseLocalRepo.listByWorkoutId(workoutId);
    await this.reorderExercises(
      workoutId,
      exercises.map((e) => e.id)
    );
  }

  // --------------------
  // Sets
  // --------------------

  async addSet(args: {
    workoutExerciseId: string;
    setType: SetType;
    isCompleted: 0 | 1;
    reps: number | null;
    weight: number | null;
    weightUnit: WeightUnit | null;
    rpe: number | null;
    rir: number | null;
    restSec: number | null;
    tempo: string | null;
    notes: string | null;
  }): Promise<string> {
    return await withTx(async (db) => this.addSetInTx(db, args));
  }

  async updateSet(
    setId: string,
    patch: Partial<
      Pick<
        LocalWorkoutSet,
        | "order_index"
        | "set_type"
        | "is_completed"
        | "reps"
        | "weight"
        | "weight_unit"
        | "rpe"
        | "rir"
        | "rest_sec"
        | "tempo"
        | "notes"
      >
    >
  ) {
    await workoutSetLocalRepo.upsert({ id: setId, ...patch } as any, {
      source: "local",
    });
  }

  async toggleSetCompleted(setId: string, completed: 0 | 1) {
    await this.updateSet(setId, { is_completed: completed });
  }

  async softDeleteSet(setId: string) {
    const deletedAt = nowIso();

    const setRow = await workoutSetLocalRepo.getById(setId);
    if (!setRow) return;

    await withTx(async (db) => {
      await db.runAsync(
        `
        UPDATE workout_sets_local
        SET deleted_at = ?, dirty = 1, sync_error = NULL,
            updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
            last_modified_at = ?
        WHERE id = ?
        `,
        [deletedAt, deletedAt, setId]
      );
    });

    await this.reindexSets(setRow.workout_exercise_id);
  }

  async listSets(workoutExerciseId: string) {
    return await workoutSetLocalRepo.listByWorkoutExerciseId(workoutExerciseId);
  }

  async reorderSets(workoutExerciseId: string, orderedSetIds: string[]) {
    await withTx(async (db) => {
      const lm = nowIso();
      for (let i = 0; i < orderedSetIds.length; i++) {
        await db.runAsync(
          `
          UPDATE workout_sets_local
          SET order_index = ?, dirty = 1, sync_error = NULL,
              updated_at = (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
              last_modified_at = ?
          WHERE id = ? AND workout_exercise_id = ? AND deleted_at IS NULL
          `,
          [i, lm, orderedSetIds[i], workoutExerciseId]
        );
      }
    });
  }

  async reindexSets(workoutExerciseId: string) {
    const sets = await workoutSetLocalRepo.listByWorkoutExerciseId(
      workoutExerciseId
    );
    await this.reorderSets(
      workoutExerciseId,
      sets.map((s) => s.id)
    );
  }

  private async addSetInTx(
    db: Db,
    args: {
      workoutExerciseId: string;
      setType: SetType;
      isCompleted: 0 | 1;
      reps: number | null;
      weight: number | null;
      weightUnit: WeightUnit | null;
      rpe: number | null;
      rir: number | null;
      restSec: number | null;
      tempo: string | null;
      notes: string | null;
    }
  ): Promise<string> {
    const row = await db.getFirstAsync<{ max_order: number | null }>(
      `
      SELECT MAX(order_index) AS max_order
      FROM workout_sets_local
      WHERE workout_exercise_id = ? AND deleted_at IS NULL
      `,
      [args.workoutExerciseId]
    );
    const nextOrder = (row?.max_order ?? -1) + 1;

    const setId = newId("ws");
    await workoutSetLocalRepo.upsert(
      {
        id: setId,
        workout_exercise_id: args.workoutExerciseId,
        order_index: nextOrder,
        set_type: args.setType,
        is_completed: args.isCompleted,
        reps: args.reps,
        weight: args.weight,
        weight_unit: args.weightUnit,
        rpe: args.rpe,
        rir: args.rir,
        rest_sec: args.restSec,
        tempo: args.tempo,
        notes: args.notes,
      } as any,
      { source: "local" }
    );

    return setId;
  }
}

export const workoutSessionService = new WorkoutSessionService();
