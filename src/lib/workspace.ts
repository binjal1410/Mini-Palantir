import type { Transaction, TransactionCategory } from "./reaction-engine";

export const categoryNames: Record<TransactionCategory, string> = { housing: "Kost & tempat tinggal", ai: "Langganan AI", internet: "Internet", laundry: "Laundry", food: "Makanan harian", shopping: "Belanja & kebutuhan", cafe: "Cafe / nongkrong", "personal-care": "Perawatan diri", transport: "Transportasi", bills: "Tagihan & kesehatan", entertainment: "Hiburan", other: "Lainnya" };
export const categoryColors: Record<TransactionCategory, string> = { housing: "#7d95c7", ai: "#a889ca", internet: "#64a8b7", laundry: "#8ab7a1", food: "#58a888", shopping: "#d1a15f", cafe: "#cf8b9f", "personal-care": "#df9a7e", transport: "#759bc9", bills: "#bb866d", entertainment: "#c27db0", other: "#9aaba4" };
export type Annotation = { note?: string; tags?: string[]; category?: TransactionCategory; reviewed?: boolean };
export type JournalEntry = { date: string; title: string; text: string; tags: string[]; updatedAt?: string };
export type Budget = { month: string; category: TransactionCategory | "all"; limit: number };
export const STANDARD_MONTHLY_BUDGETS: Record<Budget["category"], number> = {
  all: 3000000,
  housing: 700000,
  ai: 400000,
  internet: 150000,
  laundry: 100000,
  food: 1200000,
  shopping: 200000,
  cafe: 150000,
  "personal-care": 100000,
  transport: 0,
  bills: 0,
  entertainment: 0,
  other: 0,
};
export function standardBudgets(month: string, workspace: Workspace): (Budget & { id: string })[] {
  return Object.entries(STANDARD_MONTHLY_BUDGETS)
    .filter(([, limit]) => limit > 0)
    .map(([category, limit]) => {
      const saved = workspace.budgets.find(item => item.month === month && item.category === category);
      return { id: `${month}:${category}`, month, category: category as Budget["category"], limit: saved?.limit ?? limit };
    });
}
export type Goal = { name: string; target: number; saved: number; deadline: string; color?: string };
export type CashSettings = { openingBalance: number | null; asOf: string };
export type WorkspaceRecord = { kind: "annotation" | "merchant-rule" | "journal" | "budget" | "goal" | "cash" | "recurring"; id: string; data: Record<string, unknown> };
export type Workspace = { annotations: Record<string, Annotation>; rules: Record<string, TransactionCategory>; journals: (JournalEntry & { id: string })[]; budgets: (Budget & { id: string })[]; goals: (Goal & { id: string })[]; cash: CashSettings; recurring: Record<string, "confirmed" | "ignored"> };
export const emptyWorkspace: Workspace = { annotations: {}, rules: {}, journals: [], budgets: [], goals: [], cash: { openingBalance: null, asOf: "" }, recurring: {} };
export const merchantKey = (value: string) => value.trim().toLocaleLowerCase("id-ID").replace(/\s+/g, " ");
export function workspaceFromRecords(records: WorkspaceRecord[]): Workspace {
  const result: Workspace = { annotations: {}, rules: {}, journals: [], budgets: [], goals: [], cash: { openingBalance: null, asOf: "" }, recurring: {} };
  for (const row of records) {
    switch (row.kind) {
      case "annotation": result.annotations[row.id] = row.data as Annotation; break;
      case "merchant-rule": result.rules[row.id] = row.data.category as TransactionCategory; break;
      case "journal": result.journals.push({ ...row.data, id: row.id } as JournalEntry & { id: string }); break;
      case "budget": result.budgets.push({ ...row.data, id: row.id } as Budget & { id: string }); break;
      case "goal": result.goals.push({ ...row.data, id: row.id } as Goal & { id: string }); break;
      case "cash": result.cash = row.data as unknown as CashSettings; break;
      case "recurring": result.recurring[row.id] = row.data.status as "confirmed" | "ignored"; break;
    }
  }
  return result;
}
export type EnrichedTransaction = Transaction & { note: string; tags: string[]; reviewed: boolean; categorySource: "manual" | "learned" | "automatic" };
export function enrichTransactions(transactions: Transaction[], workspace: Workspace): EnrichedTransaction[] {
  return transactions.map(item => {
    const annotation = workspace.annotations[item.id] ?? {};
    const learned = workspace.rules[merchantKey(item.merchant)];
    return { ...item, category: annotation.category ?? learned ?? item.category, note: annotation.note ?? "", tags: annotation.tags ?? [], reviewed: annotation.reviewed ?? false, categorySource: annotation.category ? "manual" : learned ? "learned" : "automatic" };
  });
}
export const money = (amount: number, compact = false) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: compact ? 1 : 0, notation: compact ? "compact" : "standard" }).format(amount);
export function tagsFromText(value: string): string[] { return [...new Set(value.split(/[,#\s]+/).map(tag => tag.trim().toLowerCase()).filter(Boolean))].slice(0, 12); }
