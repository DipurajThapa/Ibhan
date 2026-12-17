# IBHAN-01 — Technical specification

**Code baseline:** `b96b64f`, reviewed 17 December 2026. This is a source-level description. It is not a deployment, security or recovery certification. See [current status](../../docs/CURRENT_STATUS.md).

## Architecture

- Next.js 16.5.1 App Router, React 19.3.1, TypeScript 5, Tailwind CSS 4.3.3 and Node.js 24. The application runs server code and API routes in the same deployment.
- Embedded `node:sqlite` persists to `DATABASE_PATH` (default `data/ibhan.db`) with WAL and foreign keys. [`src/lib/db/schema.ts`](../../src/lib/db/schema.ts) defines the schema; repositories under [`src/lib/repositories/`](../../src/lib/repositories/) own most domain access. SQLite and local uploads require persistent storage, one coordinated deployment and backed-up files.
- Role-scoped DB sessions for `admin`, `agent`, `owner` and `tenant`; password hashing, route guards and property access checks live in [`src/lib/auth/`](../../src/lib/auth/) and [`src/lib/security/`](../../src/lib/security/). A route check cannot replace cross-account authorization tests on the deployed host.
- Owner enquiries and resident repairs are saved in SQLite. Optional Apps Script and CRM webhooks mirror saved records; [`src/lib/submissions/webhook.ts`](../../src/lib/submissions/webhook.ts) logs retries. There is no runtime switch to a Sheets storage adapter.
- The public app uses metadata, structured data, `robots.ts`, `sitemap.ts` and cache/privacy headers. Keep private and token routes out of search indexes and analytics payloads.

## Main subsystems

| Subsystem | Source | Current boundary |
| --- | --- |
| Lead intake, scoring, routing, tasks | `src/lib/crm/`, `src/app/api/leads/`, `src/app/api/enquiries/` | SQLite is authoritative; live response times need measurement. |
| Rental listings, appointments and leasing | `src/lib/repositories/rental*`, `appointmentsRepository.ts`, `src/app/api/admin/rentals/` | Published/verified gates and transaction checks exist; physical truth and bank settlement remain external. |
| Owner and resident operations | `src/lib/repositories/operationsRepository.ts`, `src/app/api/owner/`, `src/app/api/tenant-requests/` | Staff and customer screens exist; service execution and final reconciliation need observation. |
| Jobs and transactional email | `src/lib/automation/jobRunner.ts`, `src/lib/notifications/email.ts` | Missing `RESEND_API_KEY` produces a distinct simulated state. Configure the scheduler and delivery monitoring for production. |
| Frappe CRM | `src/lib/integrations/frappeClient.ts`, `crmOutbox.ts`, `src/app/api/integrations/frappe/` | Durable outbox, retry and signed webhook code exist; real instance and field mapping remain unverified. |
| WhatsApp and voice | `src/lib/integrations/whatsappTemplates.ts`, `src/app/api/integrations/whatsapp/`, `src/app/api/integrations/voice/exotel/` | Adapters and webhooks exist. Live Meta and Exotel delivery and an AI voice agent are not established by repository tests. |
| AI chat | `src/lib/ai/chatAgent.ts`, `src/lib/ai/ibhanTools.ts` | Gemini is optional; grounded fallback works without an API key. Human handoff is still an operating process. |
| Documents and erasure | `src/lib/storage/documentVault.ts`, `src/app/api/documents/`, `src/app/api/admin/privacy/erase/` | Local private files and short-lived signed links exist. Encryption, off-host file backup and legal retention need review. |
| Backups and health | `scripts/backup-db.mjs`, `src/app/api/health/route.ts` | Local snapshot and basic job/backup status exist. They do not prove off-host recovery or external provider health. |

## Local verification

Use a disposable `DATABASE_PATH` and synthetic accounts. Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npx playwright test`, and `node scripts/test-free-integrations.mjs` as relevant. `npm run check:site` checks a running copy. The repository's dated walkthrough used a mock Frappe server, synthetic contacts and no external sends. Passing tests does not prove live integrations, production security, owner consent, legal validity, or business traction.

Before live customer use, verify a full operator-led service cycle, bank reconciliation, provider delivery, cross-account access, file backup and off-host restore, scheduler alerts, tenancy exit and deposit handling. Record the deployment and evidence separately from this specification.
