# Financial Watcher

Personal finance workspace built with Next.js, PostgreSQL, and a contextual 2D Rive companion.

## Run

From `web`: `npm run dev`, then open http://127.0.0.1:3000/.
`../start_saraf_pusat.bat` starts the same web app.

Keep database configuration in `.env.local` using `.env.example` as the template.
The existing Python virtual environment and Gmail OAuth files remain in the project root.
Never put secrets in `NEXT_PUBLIC_` variables.

## Vercel deployment

Set `DATABASE_URL` in the Vercel project environment variables using the Neon connection string.
Transaction and workspace API routes query Neon directly and do not require Python on Vercel.
The Gmail sync route still uses the local Python OAuth ingestor; run `npm run finance:sync` locally
after new email arrives, and the deployed dashboard will read the updated rows from Neon.

## Workspace

- Ringkasan: monthly metrics, real spending chart, category distribution, automatic insights, and watcher reactions.
- Transaksi: merchant/note/tag search, comparisons such as `>50rb`, category/date/amount/direction/review filters, sorting, pagination, and CSV export.
- Transaction editor: notes, tags, reviewed state, and manual category correction. Merchant rules apply to future and unoverridden transactions.
- Journal: free daily notes with dates and tags.
- Budget: overall/category limits per month, 80% warnings, and suggestions based on historical monthly median plus 5% room.
- Recurring: cadence/amount consistency detection, confirmation, and ignoring candidates. Frequent meals alone are not a subscription.
- Target: manual savings goals with deadlines and contribution estimates.
- Smart insights: local narrative weekly/monthly summaries, explainable anomalies, and a 30-day cash forecast.
- Asisten: grounded local factual answers, with optional provider-backed conversation.

Metadata persists in the PostgreSQL `watcher_records` table. The original `financial_logs` rows remain the source of transactions. Table creation is additive. Financial data refreshes every 60 seconds while visible and when the browser tab becomes active.

## AI setup

Open `/#settings`, choose a provider, enter its base URL and model, and save the API key when available. Supported interfaces:

- OpenAI-compatible Chat Completions, including compatible proxies and local Ollama endpoints.
- Native Google Gemini generateContent.

Key entry is optional while preparing configuration. `Uji koneksi` makes a small request with no financial context. Chat and AI summaries use server-fetched transactions, categories, notes, plans, and computed aggregates. No raw Gmail body is sent. Detailed transaction context is capped at 120 records; aggregate monthly totals cover the loaded history.

Keys are encrypted with AES-GCM in server-only `web/.data/`, ignored by Git. The status endpoint never returns the key. Backup the configuration and encryption key together if moving this local installation. Empty key input preserves the saved key; `Hapus key` clears it.

A live provider has not been configured. Transport, authentication headers, response parsing, encryption, and non-disclosure are tested against a local mock provider. Rule-based insights and summaries do not require a model and are labeled accordingly.

## Data and interpretation

Gmail uses read-only OAuth and the local Livin parser. `npm run finance:check` reports connection/counts without printing secrets. `npm run finance:sync` uses the same `.env.local` configuration as Next.js and synchronizes email transactions idempotently.

Coverage metadata is only written after complete default-query scans. Streak/zero-spending reactions require sufficient completed-day coverage. Income is excluded from spending budgets and expense totals. Forecast uses confirmed recurring commitments and historical variable flows; without a starting balance, it shows a cash delta, not a bank balance. Weekly/monthly narratives are calculated on demand while the app is open; no background scheduler is installed.

## Characters

`public/finance-character.riv` includes 7 monochrome and 3 colored artboards derived from the supplied `Character` folder. Original artwork is embedded as a mesh skin, with bones, timelines, and native vector props. Characters are chosen automatically from the reaction kind/mood.

Sources: `rive/finance-character/scene.rml` and its `assets/` directory.
Generator: `scripts/build-characters.mjs`.

- `npm run characters:build`: rebuild using local Rive CLI (`RIVE_CLI` can override its location).
- `npm run characters:capture`: capture seven poses headlessly.
- `../install-rive-cli.ps1`: install the official CLI into the local `.tools` directory on Windows.

`public/rive.wasm` matches the installed runtime and is copied by `postinstall`; the running app does not fetch it from a CDN.

## Validation

- `npm test`: financial rules, learned categories, search, recurrence, forecast, origin handling, and encrypted AI adapter tests.
- `npm run lint` and `npm run build`.
- From the project root: `venv/Scripts/python.exe -m unittest test_ingestor`.
- Browser QA covers all 9 views, desktop/mobile sizing, journal persistence across reloads, goal/budget creation, transaction notes/category learning, and AI settings. Temporary test records are removed.

Design rationale and sources: [DESIGN.md](DESIGN.md).
