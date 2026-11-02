import { getBudgetReaction, getCalendarReactions, getSyncReaction, getTransactionSignals, type CharacterReaction, type Transaction } from "./reaction-engine";

const sample = (id: string, amount: number, occurredAt: string, merchant = "Warteg Mulya"): Transaction => ({ id, amount, occurredAt, merchant, category: "food" });
const history = [sample("old-1", 20000, "2026-10-20T12:00:00+07:00"), sample("old-2", 25000, "2026-10-25T12:00:00+07:00")];
const signal = (transaction: Transaction, kind: CharacterReaction["kind"], prior = history) => getTransactionSignals(transaction, prior).find(item => item.kind === kind)!;
const now = new Date("2026-11-02T08:00:00+07:00");
const calendar = getCalendarReactions(history, now, { start: "2026-10-01", through: "2026-11-02" });

// Isolated samples: previewing never writes transactions or changes the dashboard totals.
export const reactionPreviews: { label: string; reaction: CharacterReaction }[] = [
  { label: "Kecil", reaction: signal(sample("small", 15000, "2026-11-01T12:00:00+07:00"), "small") },
  { label: "Sedang", reaction: signal(sample("medium", 65000, "2026-11-01T12:00:00+07:00"), "medium") },
  { label: "Besar", reaction: signal(sample("big", 200000, "2026-11-01T12:00:00+07:00"), "large") },
  { label: "Langganan", reaction: signal(sample("repeat", 20000, "2026-11-01T12:00:00+07:00"), "repeat") },
  { label: "Larut malam", reaction: signal(sample("late", 15000, "2026-11-01T23:00:00+07:00"), "late") },
  { label: "Sync Gmail", reaction: getSyncReaction("start") },
  { label: "Kategori", reaction: signal(sample("food", 40000, "2026-11-01T12:00:00+07:00"), "category") },
  { label: "Streak hemat", reaction: calendar.find(item => item.kind === "streak")! },
  { label: "Tanpa belanja", reaction: calendar.find(item => item.kind === "zero-day")! },
  { label: "Uang masuk", reaction: signal({ ...sample("refund", 100000, "2026-11-01T12:00:00+07:00", "Refund"), direction: "incoming" }, "income") },
  { label: "Anomali", reaction: signal(sample("anomaly", 250000, "2026-11-01T23:00:00+07:00", "Merchant Baru"), "anomaly") },
  { label: "Mingguan", reaction: calendar.find(item => item.kind === "weekly")! },
  { label: "Budget 85%", reaction: getBudgetReaction(850000, 1000000)! },
  { label: "Pertama hari ini", reaction: signal(sample("first", 15000, "2026-11-01T08:00:00+07:00"), "first-day") },
  { label: "Merchant baru", reaction: signal(sample("new", 45000, "2026-11-01T12:00:00+07:00", "Kafe Baru"), "new-merchant") },
];
