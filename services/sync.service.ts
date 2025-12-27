// services/sync.service.ts
import { supabase } from "@/lib/supabase";
import NetInfo from "@react-native-community/netinfo";

import { exerciseCatalogLocalRepo } from "@/repos/exerciseCatalog.local.repo";
import { outboxLocalRepo, OutboxRow } from "@/repos/outbox.local.repo";

// NEW: workout repos (your new normalized tables)
import { workoutLocalRepo } from "@/repos/workout.local.repo";
import { workoutSaveService } from "./workoutSave.service";

async function isOnline() {
  const s = await NetInfo.fetch();
  return s.isConnected === true;
}

class SyncService {
  private inFlight: Promise<void> | null = null;

  kick() {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.processOutbox({ max: 25 }).finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  async processOutbox(opts: { max: number }) {
    if (!(await isOnline())) return;

    for (let i = 0; i < opts.max; i++) {
      const [job] = await outboxLocalRepo.peekOldest(1);
      if (!job) return;

      const ok = await this.processOne(job);
      if (!ok) return;
    }
  }

  private async processOne(job: OutboxRow): Promise<boolean> {
    try {
      if (job.op === "upsert") {
        // ✅ NEW: one-shot workout save
        if (job.table_name === "workout_save") {
          const payload = await workoutSaveService.buildSavePayload(
            job.record_id
          );

          const { error } = await supabase.rpc("save_workout", { payload });
          if (error) throw error;

          await workoutLocalRepo.markClean(job.record_id);
          await outboxLocalRepo.remove(job.id);
          return true;
        }

        // Existing “normal” upsert jobs
        const payload = job.payload_json ? JSON.parse(job.payload_json) : null;
        if (!payload) throw new Error("Missing payload_json for upsert");

        if (job.table_name === "profiles") {
          const { id: _ignoreId, ...updates } = payload;
          const { error } = await supabase
            .from("profiles")
            .update(updates)
            .eq("id", job.record_id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from(job.table_name).upsert(payload);
          if (error) throw error;
        }

        if (job.table_name === "user_exercises") {
          await exerciseCatalogLocalRepo.markClean({
            source: "user",
            id: job.record_id,
          });
        }
      }

      if (job.op === "delete") {
        const { error } = await supabase
          .from(job.table_name)
          .delete()
          .eq("id", job.record_id);
        if (error) throw error;
      }

      await outboxLocalRepo.remove(job.id);
      return true;
    } catch (e: any) {
      const msg = e?.message ?? "Unknown sync error";
      await outboxLocalRepo.markFailed(job.id, msg);

      // if it was a workout save job, store error on the workout row (best UX)
      if (job.table_name === "workout_save") {
        await workoutLocalRepo.setSyncError(job.record_id, msg);
      }

      if (job.table_name === "user_exercises") {
        await exerciseCatalogLocalRepo.setSyncError(
          { source: "user", id: job.record_id },
          msg
        );
      }

      return false;
    }
  }
}

export const syncService = new SyncService();
