# Ibhan Property Management

Ibhan is a Joka, Kolkata property and rental operations application. It includes a public website and rental discovery flow, owner and resident portals, a field coordinator workspace, and a staff console. It uses Next.js 16, React 19, Node.js 24, and SQLite.

**Documentation status:** Start with [the current implementation and readiness record](docs/CURRENT_STATUS.md). The dated audits and roadmaps under `docs/` describe the code and plans at the time they were written; they are not evidence of live customers, delivery, or production readiness. [Documentation index](docs/README.md).

## Run locally

Use Node.js 24. The default database is `data/ibhan.db`; use a disposable `DATABASE_PATH` when testing.

1. Run `npm install`.
2. Create an untracked `.env.local` with `ADMIN_PASSWORD` and `RESIDENT_PASSWORD` for initial accounts. Keep the file and database out of Git.
3. Run `npm run dev` while editing, or `npm run build` followed by `npm start`.

`IBHAN_DEMO_SEED=true` inserts sample rental listings and must only be used with disposable data. A normal fresh database starts without those listings.

## Configuration

| Setting | Purpose and current limitation |
| --- | --- |
| `DATABASE_PATH` | SQLite file; defaults to `data/ibhan.db`. Uploads and vault files are kept on local disk beside it. Back up both the database and files. |
| `ADMIN_PASSWORD`, `RESIDENT_PASSWORD` | Seed credentials for the first administrator and resident. Set before the first database initialization. |
| `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_OFFICE_ADDRESS` | Public URL and contact details. `NEXT_PUBLIC_` values are fixed at build time. |
| `IBHAN_UPI_VPA` | Confirmed company UPI address for company charges. Staff manually reconcile payment references against the bank statement; owner rent and deposits require separate payee confirmation. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Transactional email. Without a provider key the app records a simulated result, not a delivered message. |
| `CRON_SECRET` | Protects `POST /api/internal/run-jobs`. A scheduler and alerting must be configured in the deployed environment. |
| `GOOGLE_APPS_SCRIPT_WEBHOOK_URL`, `SUBMISSION_WEBHOOK_SECRET`, `CRM_WEBHOOK_URL` | Optional outbound copies of saved records. SQLite remains the primary store. See [Google Sheets setup](docs/GOOGLE_SHEETS_SETUP.md). |
| `FRAPPE_CRM_ENABLED`, `FRAPPE_BASE_URL`, `FRAPPE_API_KEY`, `FRAPPE_API_SECRET`, `FRAPPE_SYNC_USER`, `FRAPPE_WEBHOOK_SECRET` | Optional Frappe CRM sidecar and signed inbound webhook. A real Frappe deployment and field mapping have not been verified in this repository. |
| `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` | Optional Meta WhatsApp webhook and outbound templates. Live account, approved templates, and delivery need separate verification. |
| `EXOTEL_WEBHOOK_SECRET` | Protects the optional Exotel call webhook. It does not enable an AI voice agent. |
| `GEMINI_API_KEY`, `GEMINI_CHAT_MODEL` | Optional Gemini chat. Without a key, chat uses the grounded fallback. |
| `VAULT_SIGNING_SECRET` | Signing key for short-lived document download links. The current vault stores files locally; configure a dedicated secret and protected, backed-up storage before real documents. |
| `TRUSTED_PROXY_HOPS`, `CRM_AUTOMATION_DELEGATED`, `IBHAN_DEMO_SEED` | Proxy trust, delegation of CRM follow-ups, and disposable demo listing seed. Set deliberately for each environment. |

## Check and operate

- `npx tsc --noEmit` and `npm run lint` check code locally.
- `npx playwright test` uses synthetic credentials and an isolated temporary SQLite database on port 3100. Build with a disposable database path before running it.
- `node scripts/test-free-integrations.mjs` exercises mock integrations. Passing it does not establish live provider delivery.
- `npm run backup:db` creates a local SQLite snapshot and copies the `uploads` directory under `backups` beside the configured database. The separate `vault` directory is not included. Arrange off-host copies and restore drills for the database and all files.
- `npm run check:site` checks a running copy's public pages and metadata.
- `GET /api/health` reports database access, job counts, last local backup manifest, and whether an email key is configured. It is not a full production health check.

See the [product specification](specs/IBHAN-01/PRODUCT.md), [technical specification](specs/IBHAN-01/TECH.md), and [search maintenance guide](docs/SEO_MAINTENANCE.md).
