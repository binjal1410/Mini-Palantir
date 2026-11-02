"use client";

import { useEffect, useState } from "react";
import { FinanceProvider, useFinance, type View } from "@/components/finance-context";
import { OverviewView, InsightsView } from "@/components/overview-views";
import { TransactionsView, TransactionDetail } from "@/components/transactions-view";
import { BudgetsView, GoalsView, JournalView, RecurringView } from "@/components/planning-views";
import { AssistantView, SettingsView } from "@/components/assistant-views";
import { Icon } from "@/components/ui";

const navigation: { id: View; name: string; icon: string; group: string }[] = [
  { id: "overview", name: "Ringkasan", icon: "dashboard", group: "WORKSPACE" },
  { id: "transactions", name: "Transaksi", icon: "transactions", group: "" },
  { id: "journal", name: "Journal", icon: "journal", group: "" },
  { id: "budgets", name: "Budget", icon: "budgets", group: "RENCANA & POLA" },
  { id: "recurring", name: "Rutin & langganan", icon: "recurring", group: "" },
  { id: "goals", name: "Target", icon: "goals", group: "" },
  { id: "insights", name: "Smart insights", icon: "insights", group: "PEMAHAMAN" },
  { id: "assistant", name: "Asisten", icon: "assistant", group: "" },
];
export default function Home() { return <FinanceProvider><WorkspaceApp/></FinanceProvider>; }
function WorkspaceApp() {
  const { view, setView, month, setMonth, transactions, busy, loading, error, toast, lastLoaded, sync, refresh } = useFinance();
  const periods = Array.from(new Set(transactions.map(item => item.occurredAt.slice(0, 7)))).sort().reverse();
  const [menu, setMenu] = useState(false);
  const title = view === "settings" ? "Pengaturan" : navigation.find(item => item.id === view)?.name ?? "Ringkasan";
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) { event.preventDefault(); setView("transactions"); setTimeout(() => document.querySelector<HTMLInputElement>('.search-field input')?.focus(), 50); }
      if (event.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, [setView]);
  const navigate = (next: View) => { setView(next); setMenu(false); };
  return <div className={`app-shell ${menu ? "menu-open" : ""}`}>
    {menu && <button className="sidebar-overlay" aria-label="Tutup navigasi" onClick={() => setMenu(false)}/>}
    <aside className="sidebar"><a className="brand-lockup" href="#overview" onClick={event => { event.preventDefault(); navigate("overview"); }}><span className="brand-emblem"><i/><i/><i/><i/></span><span>watcher<span className="brand-period">.</span><small>YOUR MONEY COMPANION</small></span></a><div className="workspace-switcher"><span className="workspace-avatar">G</span><div><strong>Personal workspace</strong><span>Ruang keuanganmu</span></div><Icon name="down" size={14}/></div><nav aria-label="Navigasi utama">{navigation.map(item => <div key={item.id}>{item.group && <p className="nav-group">{item.group}</p>}<button className={`nav-link ${view === item.id ? "active" : ""}`} aria-current={view === item.id ? "page" : undefined} title={item.name} onClick={() => navigate(item.id)}><Icon name={item.icon}/><span>{item.name}</span>{item.id === "transactions" && <small>{transactions.length}</small>}{item.id === "assistant" && <span className="nav-ai">AI</span>}</button></div>)}</nav><div className="sidebar-bottom"><div className="sidebar-note"><span className="sidebar-leaf"><Icon name="bookmark" size={23}/></span><p>Small habits.<br/><strong>Clearer tomorrows.</strong></p></div><button className={`nav-link ${view === "settings" ? "active" : ""}`} aria-current={view === "settings" ? "page" : undefined} onClick={() => navigate("settings")}><Icon name="settings"/><span>Pengaturan</span></button><div className="sidebar-user"><span className="user-avatar">G</span><div><strong>My finances</strong><span>Local & private</span></div><span className="live-dot"/></div></div></aside>
    <div className="workspace-main"><header className="workspace-header"><button className="icon-button mobile-menu" onClick={() => setMenu(!menu)} aria-label="Buka navigasi"><Icon name="menu"/></button><div className="breadcrumb"><span>Personal workspace</span><Icon name="chevron" size={13}/><strong>{title}</strong></div><div className="header-actions"><button className="header-search" aria-label="Cari transaksi" onClick={() => { navigate("transactions"); setTimeout(() => document.querySelector<HTMLInputElement>('.search-field input')?.focus(), 50); }}><Icon name="search" size={17}/><span>Cari apa saja...</span><kbd>/</kbd></button><span className="header-divider"/><span className="header-avatar">G</span></div></header>
    <main className="main-content"><div className="page-heading"><div><span className="page-overline">FINANCIAL WATCHER</span><h1>{title}<span className="heading-dot">.</span></h1><p>{view === "overview" ? "Satu pandangan yang lebih jernih tentang uangmu." : view === "transactions" ? "Semua aktivitas keuangan, lengkap dengan konteksnya." : view === "assistant" ? "Pahami angka dengan pertanyaan yang sederhana." : "Sedikit lebih teratur, selangkah lebih tenang."}</p></div><div className="page-tools">{!["settings", "journal", "goals"].includes(view) && <label className="period-picker"><Icon name="calendar" size={16}/><select aria-label="Periode analisis" value={month} onChange={event => setMonth(event.target.value)}><option value="all">Semua bulan</option>{periods.map(value => <option key={value} value={value}>{new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(`${value}-15T12:00:00+07:00`))}</option>)}</select></label>}<button className="button primary sync-button" disabled={busy} onClick={() => void sync()}><Icon name="recurring" size={17} className={busy ? "spinner" : ""}/>{busy ? "Menyinkronkan..." : "Sync Gmail"}</button></div></div>
    {error && <div className="error-banner" role="alert"><Icon name="warning"/><span>{error}</span><button className="text-button" onClick={() => void refresh()}>Coba lagi</button></div>}
    {loading ? <div className="loading-workspace"><span className="spinner"/><h2>Menyiapkan ruang keuanganmu...</h2><p>Membaca transaksi dan catatan dari database.</p></div> : <>{view === "overview" && <OverviewView/>}{view === "transactions" && <TransactionsView/>}{view === "journal" && <JournalView/>}{view === "budgets" && <BudgetsView/>}{view === "recurring" && <RecurringView/>}{view === "goals" && <GoalsView/>}{view === "insights" && <InsightsView/>}{view === "assistant" && <AssistantView/>}{view === "settings" && <SettingsView/>}</>}
    <footer className="workspace-footer"><span><span className={`live-dot ${error ? "offline" : ""}`}/>{error ? "Koneksi perlu diperiksa" : "Tersambung ke catatan Gmail"}</span><span>{lastLoaded ? `Diperbarui ${new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(lastLoaded))} WIB` : "Menunggu data"} ? Financial Watcher</span></footer></main></div>
    <TransactionDetail/>{toast && <div className="toast" role="status"><Icon name="check" size={17}/>{toast}</div>}
  </div>;
}
