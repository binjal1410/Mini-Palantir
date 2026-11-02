import "server-only";
import { neon } from "@neondatabase/serverless";
import { workspaceFromRecords, type WorkspaceRecord } from "./workspace";

type TransactionRow = {
  id: string | number;
  merchant_name: string;
  amount: string | number;
  transaction_date: string | Date;
  direction: string | null;
};

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL belum dikonfigurasi.");

export const sql = neon(connectionString);

export async function readNeonTransactions() {
  const rows = await sql`
    SELECT id, merchant_name, amount, transaction_date, direction
    FROM financial_logs
    ORDER BY transaction_date DESC, id DESC
  ` as unknown as TransactionRow[];
  return rows.map(row => ({
    id: String(row.id),
    merchant: row.merchant_name,
    amount: Number(row.amount),
    occurredAt: new Date(row.transaction_date).toISOString(),
    category: "other" as const,
    direction: row.direction && ["incoming", "income", "credit", "refund", "cashback", "salary"].includes(row.direction.toLowerCase())
      ? "incoming" as const
      : "outgoing" as const,
  }));
}

async function ensureWorkspaceTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS watcher_records (
      kind TEXT NOT NULL,
      record_id TEXT NOT NULL,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (kind, record_id)
    )
  `;
}

export async function neonWorkspaceCommand(input: {
  action: "read" | "upsert" | "delete";
  kind?: WorkspaceRecord["kind"];
  id?: string;
  data?: Record<string, unknown>;
  learnMerchant?: string;
}) {
  await ensureWorkspaceTable();
  if (input.action === "delete") {
    await sql`DELETE FROM watcher_records WHERE kind = ${input.kind} AND record_id = ${input.id}`;
  } else if (input.action === "upsert") {
    const data: Record<string, unknown> = { ...(input.data ?? {}), updatedAt: new Date().toISOString() };
    await sql`
      INSERT INTO watcher_records (kind, record_id, data)
      VALUES (${input.kind}, ${input.id}, ${JSON.stringify(data)}::jsonb)
      ON CONFLICT (kind, record_id) DO UPDATE
      SET data = watcher_records.data || EXCLUDED.data, updated_at = NOW()
    `;
    if (input.kind === "annotation" && data.category && input.learnMerchant) {
      const rule = { category: data.category, updatedAt: data.updatedAt };
      await sql`
        INSERT INTO watcher_records (kind, record_id, data)
        VALUES ('merchant-rule', ${input.learnMerchant}, ${JSON.stringify(rule)}::jsonb)
        ON CONFLICT (kind, record_id) DO UPDATE
        SET data = EXCLUDED.data, updated_at = NOW()
      `;
    }
  }
  const rows = await sql`
    SELECT kind, record_id, data
    FROM watcher_records
    ORDER BY updated_at DESC
  ` as unknown as Array<{ kind: WorkspaceRecord["kind"]; record_id: string; data: Record<string, unknown> }>;
  return workspaceFromRecords(rows.map(row => ({ kind: row.kind, id: row.record_id, data: row.data })));
}
