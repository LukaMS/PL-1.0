// services/sync.service.ts
import { supabase } from "@/lib/supabase";
import { outboxLocalRepo, OutboxRow } from "@/repos/outbox.local.repo";
import NetInfo from "@react-native-community/netinfo";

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

      // Stop on first failure to avoid hammering / ordering issues
      if (!ok) return;
    }
  }

  private async processOne(job: OutboxRow): Promise<boolean> {
    try {
      if (job.op === "upsert") {
        const payload = job.payload_json ? JSON.parse(job.payload_json) : null;
        if (!payload) throw new Error("Missing payload_json for upsert");

        // ✅ Special-case: profiles should be UPDATE (not UPSERT)
        // because server profiles has NOT NULL fields like email/role
        // and we don't want to allow changing them anyway.
        if (job.table_name === "profiles") {
          // don't update primary key
          const { id: _ignoreId, ...updates } = payload;

          const { error } = await supabase
            .from("profiles")
            .update(updates)
            .eq("id", job.record_id);

          if (error) throw error;
        } else {
          // ✅ Generic upsert for role tables like coach_profiles
          const { error } = await supabase.from(job.table_name).upsert(payload);
          if (error) throw error;
        }
      } else if (job.op === "delete") {
        const { error } = await supabase
          .from(job.table_name)
          .delete()
          .eq("id", job.record_id);
        if (error) throw error;
      }

      await outboxLocalRepo.remove(job.id);
      return true;
    } catch (e: any) {
      await outboxLocalRepo.markFailed(
        job.id,
        e?.message ?? "Unknown sync error"
      );
      return false;
    }
  }
}

export const syncService = new SyncService();
