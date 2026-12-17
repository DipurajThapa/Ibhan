# 01 — Existing Application and Architecture Audit

> **Historical document notice (17 December 2026):** This is a pre-implementation design and cost snapshot. The current code already contains a Frappe outbox, webhook and communication adapters; a live Frappe, Meta or Exotel connection is still unverified. Recheck product, license and price claims before a deployment decision. See [current implementation and readiness](../CURRENT_STATUS.md).

**Project:** Ibhan Property Management (`C:\Siyawat\Ibhan Interiors\Ibhan PM\Ibhan`)  
**Audit Date:** 16 December 2026  
**Scope:** Full-stack codebase, database schema, CRM engine, portals, security, integrations, and operational readiness.

---

## 1. Executive Summary of Current State

Ibhan Property Management is **not** a static lead-generation brochure site. It is a purpose-built, full-stack **Next.js 16.5.1 + React 19.3.1 + Node.js 24 SQLite** property management platform containing **19 pages**, **64 HTTP API route files**, **32 relational database tables**, an **in-house automated CRM workflow engine**, and **four role-scoped portals** (Admin Console, Field Agent Workspace, Owner Portal, and Resident Support Portal).

However, per both direct codebase inspection and the repository's own independent readiness review (`docs/Independent-readiness-2026-12-16.md`), the platform is currently at **pre-production / supervised synthetic rehearsal stage** focused on Joka, Kolkata residential corridors (Godrej Se7en, DTC Southern Heights, PS The 102, IIM Joka & Diamond Park). Several operational gaps remain in staff UI completeness, multi-channel communication (no two-way email/WhatsApp inbox or telephony logging), financial reconciliation, and off-host disaster recovery.

---

## 2. Technology Stack & Architecture

| Layer | Observed Implementation | Codebase Evidence |
| --- | --- | --- |
| **Framework & Runtime** | Next.js `16.5.1` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`), React `19.3.1`, TypeScript `5`, Node.js `24` | `package.json`, `next.config.ts`, `README.md` |
| **Styling & Design System** | Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), Lucide icons (`1.92.0`), custom CSS design tokens (`Plus Jakarta Sans` + `Inter`, warm stone `#F5F3EE`, charcoal `#262924`, slate `#5B7186`, amber `#D4943A`) | `src/styles/ibhan-tokens.css`, `public/fonts/` |
| **Database** | Embedded SQLite via Node.js 24 built-in `node:sqlite` (`DatabaseSync`), stored at `data/ibhan.db` (overrideable via `DATABASE_PATH`). Configured with `WAL` mode, `foreign_keys = ON`, `busy_timeout = 5000`, and re-entrant `SAVEPOINT` transactions (`inTransaction()`). | `src/lib/db/client.ts`, `src/lib/db/schema.ts` |
| **File Storage** | Local filesystem beside SQLite (`uploads/` relative to `DATABASE_PATH`) for tenant repair photos (5 MB limit, MIME + magic-byte validation). | `src/lib/db/client.ts`, `src/app/api/tenant-requests/` |
| **Authentication & RBAC** | Custom salted `scryptSync` + `timingSafeEqual` password hashing; DB-backed `sessions` table with 30-day TTL; `HttpOnly`, `SameSite=Lax` (`ibhan_session`) cookies; 4 roles (`admin`, `agent`, `owner`, `tenant`); property-scoped authorization via `property_stakeholders`. | `src/lib/auth/session.ts`, `src/lib/auth/password.ts`, `src/lib/security/propertyAccess.ts` |
| **CSRF & HTTP Security** | `verifySameOrigin()` checks `Sec-Fetch-Site`, `Origin`, and `Referer` on admin mutations; `next.config.ts` sets `CSP`, `HSTS`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, and `X-Robots-Tag: noindex, nofollow` on private routes. | `src/lib/security/csrf.ts`, `next.config.ts` |
| **Email & Notifications** | Transactional email via Resend REST API (`RESEND_API_KEY`); falls back cleanly to `dev_sink` simulated mode when unconfigured. WhatsApp is click-to-chat URL generation only (`wa.me/...`). | `src/lib/notifications/email.ts`, `src/config/site.ts` |
| **External Sync** | Asynchronous outbound webhook mirroring (`mirrorToWebhook`) using Next.js `after()`, 3 bounded retries (`0ms`, `1.5s`, `4s`), persisted in `webhook_deliveries` with manual admin retry (`/api/admin/webhooks/[id]/retry`). Supports `CRM_WEBHOOK_URL` or `GOOGLE_APPS_SCRIPT_WEBHOOK_URL`. | `src/lib/submissions/webhook.ts`, `docs/GOOGLE_SHEETS_SETUP.md` |
| **Background Jobs** | SQLite-backed idempotent job queue (`automation_jobs`) triggered by external cron calling `POST /api/internal/run-jobs` (`Bearer CRON_SECRET`) or admin trigger `/api/admin/jobs/run`. | `src/lib/automation/jobRunner.ts` |
| **Testing & Backups** | Playwright E2E suite (`tests/e2e/`), custom site health/SEO checker (`scripts/site-check.mjs`), hot SQLite `VACUUM INTO` backup + uploads copy with 14-day local rotation (`scripts/backup-db.mjs`). | `playwright.config.ts`, `scripts/backup-db.mjs` |

---

## 3. Application Surface & Database Inventory

### 3.1 Pages (`src/app/**/page.tsx` — 19 Pages)
- **Public Marketing & SEO (9 pages):** `/` (Home), `/property-management`, `/rental-management`, `/rentals`, `/rentals/[slug]`, `/blog`, `/blog/[slug]`, `/about`, `/contact`, `/privacy`, `/terms`.
- **Self-Service Customer Flows (3 pages):** `/appointments/manage` (token-based reschedule/cancel), `/agreements/sign/[token]` (digital service/rental agreement signing), `/payments/[token]` (UPI payment checkout & UTR submission), `/newsletter/unsubscribe`.
- **Authenticated Role Portals (4 pages):** `/admin` (Staff Console), `/agent` (Field Coordinator Mobile Workspace), `/owner` (Owner Oversight Portal), `/tenant-support` (Resident Repair & Support Portal).

### 3.2 Relational Schema (`src/lib/db/schema.ts` — 32 Tables)
- **Identity & Security (3):** `users`, `sessions`, `security_audit_logs`.
- **CRM & Lead Intake (7):** `crm_contacts`, `crm_leads`, `crm_lead_activities`, `crm_follow_up_tasks`, `owner_enquiries`, `callback_requests`, `agent_routing_rules`.
- **Appointments & Consultations (2):** `appointments`, `consultations`.
- **Rental Marketplace & Leasing Pipeline (5):** `rental_listings`, `rental_applications`, `rental_offers`, `property_reservations`, `handover_checklists`.
- **Property Operations & Post-Onboarding (7):** `properties`, `property_stakeholders`, `tenancies`, `onboarding_tasks`, `inspections`, `tenant_requests`, `owner_approvals`, `monthly_statements`.
- **Commercials & Legal (2):** `agreements`, `payments`.
- **Content, Attribution & System Plumbing (5):** `blog_posts`, `newsletter_subscribers`, `funnel_events`, `automation_jobs`, `webhook_deliveries`.

---

## 4. Built-in CRM & Workflow Capabilities Audit

`src/lib/crm/workflowEngine.ts` (1,059 lines) already implements significant CRM functionality:
1. **Unified Lead Intake (`captureAndAutomateLead`):** Captures 10 distinct `lead_type` values (`vacant_care_assessment`, `maintenance_estimate`, `rental_assessment`, `rental_enquiry`, `property_visit`, `owner_consultation`, `nri_consultation`, `blog_checklist_lead`, `owner_enquiry`, `quick_callback`) across 8 personas (`nri_owner`, `vacant_investor`, `joint_owner`, `portfolio_investor`, `landlord`, `maintenance_owner`, `resident_family`, `prospective_tenant`).
2. **Deterministic Scoring & SLA:** Scores leads `20–100` based on Joka corridor priority (Godrej Se7en, DTC Southern Heights, PS The 102), lead type, owner location (NRI/outstation boost), email presence, and rental budget/move-in urgency. Assigns `high` / `medium` / `standard` priority with a universal **2-working-hour** SLA (Mon–Sat IST via `workingHours.ts`).
3. **Deduplication & Contact Normalization:**
   - **5-minute exact-duplicate suppression** on normalized 10-digit phone tail + lead type + locality + source page (merges notes/metadata without creating duplicate tasks).
   - **Master `crm_contacts` upsert** linking 1 contact to multiple leads/opportunities while preserving first-touch and last-touch UTM attribution.
4. **Automated Routing & Matching:** Matches leads against `agent_routing_rules` (falling back to team defaults: Joka Repairs, Joka Rentals, Senior Coordinator for NRI/High Priority, Joka Home Care) and auto-matches `rental_enquiry` leads to up to 3 verified published `rental_listings`.
5. **Automated Follow-Up Tasks & Lifecycle Jobs (`jobRunner.ts`):** Generates 2–3 initial tasks per lead, sends acknowledgement emails, queues 24h/today appointment reminders, flags missed appointments, releases expired property holds, sends 2h unattended-lead reminders and 24h admin escalations, sends 48h pending-agreement reminders, caps unanswered automated follow-ups at 2 (`maxUnansweredFollowUps = 2`), activates scheduled tenancies on IST start date, and queues 60-day / 30-day lease renewal notices.

---

## 5. What Works, What Is Incomplete, What Is Duplicated

### 5.1 Working Well (Do NOT Replace Without Proven Need)
- **Public Website & SEO/AEO/GEO:** High-performance Next.js 16 storefront (~155–158 KB JS budget), structured data, AVIF/WebP, blog CMS, and verified rental listings with public/private data redaction (`PUBLIC_LISTING_COLUMNS` + `redactPublicText`).
- **Atomic Domain Transactions:** Transactional intake (`inTransaction()`), single-transaction rental deal closure (`closeRentalDeal`), and property-scoped RBAC (`property_stakeholders`).
- **Privacy & Security Foundations:** `scryptSync` auth, CSRF `verifySameOrigin`, `noindex` private routes, audit logging, and PII redaction on public listings.
- **Zero-dependency Reliability:** Single-node Node 24 + SQLite deployment with zero external database hosting cost for early operations.

### 5.2 Incomplete / Operational Gaps (Validated by Codebase & Readiness Review)
- **No Two-Way Communication Inbox:** Email is outbound-only (Resend) and WhatsApp is static `wa.me` links. Staff cannot see customer email replies, WhatsApp conversation threads, or phone call logs inside a unified customer timeline.
- **No Telephony / Call Tracking:** Indian property management relies heavily on phone calls (especially for NRIs and tenant visits); there is no Exotel/Twilio click-to-call or call recording/logging.
- **Fragmented Admin UX & Large Monolithic Components:** `AdminConsoleClient.tsx` (1,644 lines) and `RentalsAndBookingsTab.tsx` (1,106 lines) are becoming maintenance bottlenecks; several operational steps (owner conversion, handover, statements, agent provisioning) still lack complete, streamlined UI workflows.
- **Sales Pipeline Ergonomics:** No Kanban drag-and-drop deal board, no saved custom views/filters for coordinators, and no ad-hoc custom field creation without code deployments.
- **No True Accounting / Financial Reconciliation:** `monthly_statements` and `payments` rely on manual UTR verification and manually entered rent/fees—no automated bank reconciliation, GST invoicing, or owner trust-account ledger.
- **Infrastructure & DR Limits:** Single-writer SQLite on local disk (no off-host encrypted backup automation yet; in-memory rate limiting; requires an external cron to invoke `/api/internal/run-jobs`).

### 5.3 Duplication Already Present in Codebase
- **Legacy vs. Unified Lead Tables:** `owner_enquiries` and `callback_requests` coexist alongside `crm_leads`, requiring `src/lib/crm/statusSync.ts` to keep statuses synchronized. Introducing a third CRM store without a strict single-source-of-truth boundary would worsen this duplication.
- **Dual Notification/Sync Mechanisms:** Outbound webhooks (`webhook_deliveries` via `after()`) and scheduled emails/reminders (`automation_jobs` via cron) are separate queues with different retry/monitoring surfaces.

---

## 6. Hosting & Deployment Reality

- **Current Target Hosting:** Single persistent-disk Node.js 24 host (VPS or container with mounted volume) because `data/ibhan.db` and `data/uploads/` must reside on persistent, backed-up storage. Serverless/ephemeral platforms (like standard Vercel without an external DB) are **incompatible** with the current SQLite + local-uploads design.
- **Operational Implication for Frappe:** Hosting Frappe requires a completely separate runtime stack (Python + MariaDB + Redis + Nginx/Gunicorn/Bench or Frappe Cloud). Running Frappe therefore introduces a **second independent technology stack and database engine** alongside Node.js/SQLite.
