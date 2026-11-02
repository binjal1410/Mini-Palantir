"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { emptyWorkspace, enrichTransactions, type Workspace, type WorkspaceRecord } from "@/lib/workspace";
import { jakartaDay, getSyncReaction, getTransactionReaction, type Coverage, type Transaction } from "@/lib/reaction-engine";
import { useReactionQueue } from "./use-reaction-queue";

export type View = "overview" | "transactions" | "journal" | "budgets" | "recurring" | "goals" | "insights" | "assistant" | "settings";
function useFinanceState() {
  const [raw, setRaw] = useState<Transaction[]>([]), [workspace, setWorkspace] = useState<Workspace>(emptyWorkspace);
  const [view, setViewState] = useState<View>("overview"), [month, setMonth] = useState("");
  const [now, setNow] = useState(""), [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null), [coverage, setCoverage] = useState<Coverage | undefined>();
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [toast, setToast] = useState(""), [lastLoaded, setLastLoaded] = useState("");
  const { event, show } = useReactionQueue();
  const transactions = useMemo(() => enrichTransactions(raw, workspace), [raw, workspace]);
  function setView(next: View) { setViewState(next); if (typeof window !== "undefined") window.history.replaceState(null, "", `#${next}`); }
  async function refresh(signal?: AbortSignal) {
    try {
      const [response, records] = await Promise.all([fetch("/api/transactions", { cache: "no-store", signal }), fetch("/api/workspace", { cache: "no-store", signal })]);
      const data = await response.json(), state = await records.json();
      if (!response.ok) throw new Error(data.error);
      setRaw(data.transactions); setCoverage(data.coverage); setLastLoaded(new Date().toISOString());
      if (records.ok) setWorkspace(state); else throw new Error(state.error);
      setError(""); return data.transactions as Transaction[];
    } catch (failure) { if (!signal?.aborted) setError(failure instanceof Error ? failure.message : "Data belum dapat dimuat."); }
    finally { if (!signal?.aborted) setLoading(false); }
  }
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      const initial = window.location.hash.slice(1);
      if (["overview", "transactions", "journal", "budgets", "recurring", "goals", "insights", "assistant", "settings"].includes(initial)) setViewState(initial as View);
      const date = new Date().toISOString(); setNow(date); setMonth(jakartaDay(date).slice(0, 7));
      try { localStorage.removeItem("financial-watcher-character"); } catch {}
      return refresh(controller.signal);
    });
    const visible = () => { if (!document.hidden) { setNow(new Date().toISOString()); void refresh(controller.signal); } };
    const clock = setInterval(visible, 60000); document.addEventListener("visibilitychange", visible);
    return () => { controller.abort(); clearInterval(clock); document.removeEventListener("visibilitychange", visible); };
  }, []);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 4500); return () => clearTimeout(timer); }, [toast]);
  async function save(kind: WorkspaceRecord["kind"], id: string, data: Record<string, unknown>, learnMerchant?: string) {
    try {
      const response = await fetch("/api/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id, data, learnMerchant }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error);
      setWorkspace(result); setToast("Perubahan tersimpan."); return true;
    } catch (failure) { setToast(failure instanceof Error ? failure.message : "Perubahan belum tersimpan."); return false; }
  }
  async function remove(kind: WorkspaceRecord["kind"], id: string) {
    try {
      const response = await fetch("/api/workspace", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, id }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error);
      setWorkspace(result); setToast("Data dihapus."); return true;
    } catch { setToast("Data belum terhapus. Coba lagi."); return false; }
  }
  async function sync() {
    if (busy) return; setBusy(true); setError("");
    try {
      const response = await fetch("/api/sync", { method: "POST" }); const data = await response.json(); if (!response.ok) throw new Error(data.error);
      const updated = await refresh(); const added = new Set<string>(data.newTransactionIds ?? []);
      const fresh = updated?.filter(item => added.has(item.id)) ?? [];
      show([getSyncReaction("complete", fresh.length), ...fresh.slice(0, 8).map(item => getTransactionReaction(item, updated!))]);
      setToast(`${fresh.length} transaksi baru. Sinkronisasi selesai.`);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Sinkronisasi gagal."); show([getSyncReaction("error")]); }
    finally { setBusy(false); }
  }
  return { transactions, raw, workspace, view, setView, month, setMonth, now, today: now ? jakartaDay(now) : "", query, setQuery, selectedId, setSelectedId, coverage, busy, loading, error, toast, notify: setToast, lastLoaded, event, show, refresh, save, remove, sync };
}
type FinanceState = ReturnType<typeof useFinanceState>;
const Context = createContext<FinanceState | null>(null);
export function FinanceProvider({ children }: { children: ReactNode }) { const value = useFinanceState(); return <Context.Provider value={value}>{children}</Context.Provider>; }
export function useFinance() { const context = useContext(Context); if (!context) throw new Error("FinanceProvider missing"); return context; }
