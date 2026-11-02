# Financial Watcher — workspace redesign

Research date: 2 November 2026.

## References and interpretation

- [Monarch Tracking](https://www.monarch.com/features/tracking): searchable transactions, editable categorization, period-based reporting, recurring review, and a customizable dashboard.
- [Lunch Money Transactions](https://lunchmoney.app/features/transactions): categories, tags, transaction review, and quick/advanced filters as primary workflows.
- [Copilot Money](https://www.copilot.money/): financial context and actionable assistant suggestions placed near the underlying data.

These are workflow references, not a claim to reproduce their proprietary designs or exact visual tokens. The chosen direction is an original, desktop-oriented workspace with a dark sidebar and calm light content area. It replaces the earlier composition of phone-shaped cards.

## Visual system

- Sidebar: charcoal green `#182b24`, 232 px on desktop; icon rail on tablets; drawer on phones.
- Content: warm near-white `#f7f9f7`, white surfaces, subtle `#e7ede8` dividers.
- Primary action: emerald `#2c8969`.
- Typography: Geist, tabular monetary values, restrained heading hierarchy.
- Cards: 12–15 px radii; spacing generally 16/20/24/32 px.
- Charts: actual transaction amounts, soft area fill, visible date and currency axes, keyboard/pointer exploration.
- Motion: no shifting cards; Rive motion is limited to the contextual companion. Reduced motion and hidden-tab pausing are retained.

## Information architecture

Ringkasan → Transaksi → Journal → Budget → Rutin & langganan → Target → Smart insights → Asisten → Pengaturan.

The dashboard starts with period-scoped outflow, recorded inflow, net flow, and budget/average transaction metrics. A 30-day spending chart and a small automatic watcher form the main row. Contextual insight cards and the transaction table follow. Cash flow is never labeled as an actual bank balance.

Transactions open an editor for notes, tags, categories, and review status. Category corrections can teach a merchant rule. Journal, plans, and corrections persist in PostgreSQL. Recurring candidates require review before becoming fixed commitments in the cash forecast.

## Product boundaries

- The watcher is fully automatic; there is no character picker in the main interface.
- Forecast distinguishes an entered starting balance from an estimated cash delta and states its historical assumptions.
- Rule-based insight and local factual answers work without an AI key. Provider-backed answers are explicitly labeled.
- API configuration is server-side. The settings endpoint returns provider/model/status, never the key.
- Gmail continues to use read-only OAuth and the local parser; AI receives structured transactions and notes, not raw email bodies.
