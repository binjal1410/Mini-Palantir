"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { money, categoryNames } from "@/lib/workspace";
import type { TransactionCategory } from "@/lib/reaction-engine";

const paths: Record<string, string> = {
  dashboard: "M3 3h7v7H3z M14 3h7v11h-7z M3 14h7v7H3z M14 18h7v3h-7z", transactions: "M4 7h16 M16 3l4 4-4 4 M20 17H4 M8 13l-4 4 4 4",
  journal: "M5 3h14v18H5z M8 7h8 M8 11h8 M8 15h5", budgets: "M12 3a9 9 0 1 0 9 9h-9z M15 2v7h7a9 9 0 0 0-7-7z", recurring: "M20 7v5h-5 M4 17v-5h5 M6 8a7 7 0 0 1 12-2l2 3 M4 15l2 3a7 7 0 0 0 12-2",
  goals: "M12 3a9 9 0 1 0 9 9 M12 7a5 5 0 1 0 5 5 M12 12l9-9 M16 3h5v5", insights: "M3 18l6-6 4 3 8-11 M15 4h6v6", assistant: "M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z", settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z",
  search: "M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15 M16 16l5 5", chevron: "M9 5l7 7-7 7", down: "M6 9l6 6 6-6", plus: "M12 5v14 M5 12h14", close: "M5 5l14 14 M19 5 5 19", arrow: "M4 12h16 M14 6l6 6-6 6", up: "M7 17 17 7 M7 7h10v10", download: "M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4", filter: "M3 6h18 M6 12h12 M9 18h6", calendar: "M4 5h16v16H4z M8 2v6 M16 2v6 M4 10h16", check: "M5 12l4 4L19 6", dots: "M5 12h.01 M12 12h.01 M19 12h.01", external: "M14 3h7v7 M21 3 10 14 M10 3H3v18h18v-7", wallet: "M3 6h16v15H3z M3 6V3h14v3 M15 11h6v5h-6z", food: "M5 3v7a3 3 0 0 0 6 0V3 M8 3v18 M19 3v18 M19 3c-4 3-4 9 0 9", transport: "M4 14l2-8h12l2 8v6h-3v-3H7v3H4z M4 13h16 M7 16h.01 M17 16h.01", shopping: "M4 7h16l-1 14H5z M8 7V5a4 4 0 0 1 8 0v2", bills: "M6 2h12v20l-3-2-3 2-3-2-3 2z M9 7h6 M9 11h6", entertainment: "M4 8h16l2 10-4 2-4-4h-4l-4 4-4-2z M7 10v5 M5 12.5h4 M16 11h.01 M19 14h.01", other: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z", warning: "M12 3 2 21h20z M12 9v5 M12 17h.01", moon: "M20 14A8 8 0 0 1 10 4a9 9 0 1 0 10 10", bookmark: "M6 3h12v18l-6-4-6 4z", edit: "M4 16 16 4l4 4L8 20H4z M13 7l4 4", trash: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7", send: "M3 3 22 12 3 21l4-9z M7 12h15", lock: "M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4", menu: "M4 6h16 M4 12h16 M4 18h16", info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 10v7 M12 7h.01",
};
export function Icon({ name, size = 19, className = "" }: { name: string; size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] ?? paths.other} /></svg>;
}
export function CategoryMark({ category }: { category: TransactionCategory }) { return <span className={`category-mark category-${category}`}><Icon name={category} size={17} /></span>; }
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: string }) { return <span className={`badge badge-${tone}`}>{children}</span>; }
export function Empty({ title, text, icon = "journal", action }: { title: string; text: string; icon?: string; action?: ReactNode }) { return <div className="empty-state"><span className="empty-icon"><Icon name={icon} size={25} /></span><h3>{title}</h3><p>{text}</p>{action}</div>; }
export function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    const previous = document.body.style.overflow; document.body.style.overflow = "hidden";
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") close.current(); if (event.key === "Tab") { const dialog = document.querySelector("[role=dialog]"); const focusable = [...(dialog?.querySelectorAll<HTMLElement>('button,input,select,textarea,[tabindex="0"]') ?? [])].filter(item => !item.hasAttribute("disabled")); const first = focusable[0], last = focusable.at(-1); if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } } };
    document.addEventListener("keydown", key);
    document.querySelector<HTMLElement>('[role="dialog"] input, [role="dialog"] textarea, [role="dialog"] button')?.focus();
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", key); active?.focus(); };
  }, []);
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section role="dialog" aria-modal="true" aria-label={title} className={`modal ${wide ? "modal-wide" : ""}`}><header><h2>{title}</h2><button className="icon-button" aria-label="Tutup" onClick={onClose}><Icon name="close" /></button></header>{children}</section></div>;
}
export function CategoryOptions({ all = false }: { all?: boolean }) { return <>{all && <option value="all">Seluruh pengeluaran</option>}{Object.entries(categoryNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</>; }
export function Progress({ value, warning = false }: { value: number; warning?: boolean }) { return <div className={`progress-track ${warning ? "is-warning" : ""}`}><span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>; }
export function Stat({ label, value, detail, tone = "neutral", icon }: { label: string; value: number | string; detail: string; tone?: string; icon: string }) { return <article className="stat-card"><div className="stat-top"><span>{label}</span><Icon name={icon} size={17} /></div><strong>{typeof value === "number" ? money(value) : value}</strong><p className={`text-${tone}`}>{detail}</p></article>; }
