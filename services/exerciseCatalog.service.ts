// services/exerciseCatalog.service.ts
import { exerciseCatalogLocalRepo } from "@/repos/exerciseCatalog.local.repo";
import { outboxLocalRepo } from "@/repos/outbox.local.repo";
import { EXERCISE_SEED } from "@/seed/exercises.seed";
import * as Crypto from "expo-crypto";
function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? Crypto.randomUUID();
}

export class ExerciseCatalogService {
  async ensureSeeded() {
    const count = await exerciseCatalogLocalRepo.countAll();
    if (count > 0) return;

    // Seed as "global" locally (not dirty, no outbox)
    for (const ex of EXERCISE_SEED) {
      await exerciseCatalogLocalRepo.upsert(
        {
          source: "global",
          id: ex.id,
          user_id: null,
          name: ex.name,
          category: ex.category ?? null,
          description: ex.description ?? null,
        },
        { source: "remote" } // important: not dirty
      );
    }
  }

  async search(opts: {
    query?: string;
    category?: string | null;
    limit?: number;
  }) {
    await this.ensureSeeded();
    return exerciseCatalogLocalRepo.search(opts);
  }

  async createUserExercise(opts: {
    userId: string;
    name: string;
    category?: string | null;
    description?: string | null;
  }) {
    const id = makeId();

    await exerciseCatalogLocalRepo.upsert(
      {
        source: "user",
        id,
        user_id: opts.userId,
        name: opts.name,
        category: opts.category ?? null,
        description: opts.description ?? null,
      },
      { source: "local" }
    );

    await outboxLocalRepo.enqueueReplace("user_exercises", id, "upsert", {
      id,
      user_id: opts.userId,
      name: opts.name,
      category: opts.category ?? null,
      description: opts.description ?? null,
      updated_at: new Date().toISOString(),
    });

    return { id };
  }
}

export const exerciseCatalogService = new ExerciseCatalogService();
