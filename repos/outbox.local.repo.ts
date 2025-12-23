import { getDb } from "@/lib/db";
import * as Crypto from "expo-crypto";
function makeId() {
  return globalThis.crypto?.randomUUID?.() ?? Crypto.randomUUID();
}

export type OutboxOp = "upsert" | "delete";

export type OutboxRow = {
  id: string;
  table_name: string;
  record_id: string;
  op: OutboxOp;
  payload_json: string | null;
  created_at: string;
  retry_count: number;
  last_error: string | null;
};

export class OutboxLocalRepo {
  async enqueueReplace(
    tableName: string,
    recordId: string,
    op: OutboxOp,
    payload: any
  ) {
    const db = await getDb();
    const now = new Date().toISOString();
    const id = makeId();

    await db.execAsync("BEGIN;");
    try {
      await db.runAsync(
        `DELETE FROM outbox WHERE table_name = ? AND record_id = ? AND op = ?`,
        [tableName, recordId, op]
      );

      await db.runAsync(
        `INSERT INTO outbox (id, table_name, record_id, op, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
        [id, tableName, recordId, op, JSON.stringify(payload ?? null), now]
      );

      await db.execAsync("COMMIT;");
    } catch (e) {
      await db.execAsync("ROLLBACK;");
      throw e;
    }
  }

  async enqueue(
    tableName: string,
    recordId: string,
    op: OutboxOp,
    payload: any
  ) {
    const db = await getDb();
    const now = new Date().toISOString();
    const id = makeId();

    // relies on defaults for retry_count + last_error (as per your schema)
    await db.runAsync(
      `INSERT INTO outbox (id, table_name, record_id, op, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, tableName, recordId, op, JSON.stringify(payload ?? null), now]
    );
  }

  async peekOldest(limit = 10): Promise<OutboxRow[]> {
    const db = await getDb();
    return (
      (await db.getAllAsync<OutboxRow>(
        `SELECT * FROM outbox ORDER BY created_at ASC LIMIT ?`,
        [limit]
      )) ?? []
    );
  }

  async remove(id: string) {
    const db = await getDb();
    await db.runAsync(`DELETE FROM outbox WHERE id = ?`, [id]);
  }

  async markFailed(id: string, message: string) {
    const db = await getDb();
    await db.runAsync(
      `
      UPDATE outbox
      SET retry_count = retry_count + 1,
          last_error = ?
      WHERE id = ?
      `,
      [message, id]
    );
  }
}

export const outboxLocalRepo = new OutboxLocalRepo();
