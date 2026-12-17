# 01 — Current State Audit

> **Historical document notice (17 December 2026):** This audit, specification or plan reflects the earlier 16 December baseline. Several items listed as missing have since been implemented. It remains useful for rationale, but is not a current feature or launch checklist. See [current implementation and readiness](../CURRENT_STATUS.md).

**Project:** Ibhan Property Management (`C:\Siyawat\Ibhan Interiors\Ibhan PM\Ibhan`)  
**Audit Date:** 2026-12-16  
**Scope:** Property management, rental management, and rental brokerage operations (property sales and resale are explicitly out of scope).  
**Mode:** Read-only architectural, functional, and security audit based on codebase inspection, SQLite schema (`src/lib/db/schema.ts`), and observed automated verification (`npm run lint`, `npm run build`, `scripts/site-check.mjs`, and 9 Playwright E2E tests).

---

## 1. Architecture & Stack Summary

- **Runtime:** Next.js 16.5.1 (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`), React 19.3.1, TypeScript 5, Tailwind CSS 4.3.3.
- **Persistence:** Embedded SQLite via Node.js built-in `node:sqlite` (`data/ibhan.db`, WAL mode, foreign keys enabled). No external database, queue, or email/SMS provider is currently active.
- **Authentication:** `scryptSync` + `timingSafeEqual` (`src/lib/auth/password.ts`), DB-backed `sessions` table (`30`-day TTL, `HttpOnly`, `SameSite=Lax`), constant-time unknown-account check (`src/lib/auth/session.ts`).
- **Assets & Caching:** 19 optimised WebP images (`1.86 MB` total), self-hosted fonts (`immutable`), revalidating cache headers for `/images/*`, `/brand/*`, and `/_next/image` (`max-age=86400`), `private, no-store` on `/api/*`.

---

## 2. Feature Inventory & Evidence-Based Classification

Classification key: **Complete & Verified** | **Partially Implemented** | **Superficially Implemented** | **Missing** | **Broken / Defect** | **Duplicated** | **Unverified**

| Area / Feature | Status | Codebase & Test Evidence | Gaps / Defects Identified |
|---|---|---|---|
| Public marketing pages (`/`, `/property-management`, `/rental-management`, `/about`, `/contact`, `/blog`, `/privacy`, `/terms`) | **Complete & Verified** | 13/13 pages pass `site-check.mjs`; 9/9 Playwright E2E tests pass; WebP images & SEO metadata verified. | Homepage `EditorialStatement.tsx` displays hardcoded illustrative visit log, repair quote, and March 2026 statement rather than real owner data (clearly labelled as sample). |
| Unified Lead Capture & CRM Pipeline (`/api/leads`, `workflowEngine.ts`, `LeadPipelineTab.tsx`) | **Partially Implemented** | Saves to `crm_leads`, `crm_lead_activities`, `crm_follow_up_tasks`; deterministic scoring (`0–100`), phone-tail/email duplicate detection, UTM attribution, stage-triggered tasks, CSV export. | Coordinators are hardcoded strings (`workflowEngine.ts:107-125`). No `customers` or `properties` master records; winning a lead (`stage = 'won'`) only creates a text task—no customer/property conversion or onboarding tracker. |
| Legacy Form Tables (`owner_enquiries`, `callback_requests`) | **Duplicated** | `/api/enquiries` and `/api/callbacks` write to separate tables AND mirror into `crm_leads`; `statusSync.ts` syncs statuses back and forth. | Creates two parallel views in `/admin` (`Lead Pipeline` vs `Owner Forms`) for the same customer enquiry. |
| Appointment & Property Visit Booking (`/api/appointments`, `/api/appointments/slots`, `AppointmentScheduler.tsx`) | **Partially Implemented** | Transactional slot conflict prevention (`409 Conflict` verified in E2E), links to existing CRM lead, creates reminder task. | Global single-slot pool (not per-agent availability). No customer reschedule/cancel self-service link. No automated email/calendar confirmation or reminder dispatch—`reminder_status` is updated manually by admin. |
| Verified Rental Listings (`/rentals`, `/rentals/[slug]`, `/api/admin/listings`) | **Partially Implemented** | Enforces `verified = 1 AND status = 'published'`; `proxy.ts` returns true `404` for draft/unverified slugs (verified in E2E). | Admin form currently has no photo upload/picker UI (`photos_json` defaults to `[]` unless sent via API). No `reserved` hold state, no tenant application/screening workflow, no owner-approval step, no automatic occupancy transition. |
| Newsletter Funnel (`NewsletterSignupSection.tsx`, `newsletterRepository.ts`) | **Broken / Defect** | Consent capture, subscribe, CSV export, and token/email unsubscribe work (verified in E2E). | **Confirmed Bug:** `NewsletterSignupSection.tsx` submits topic values `vacant-nri`, `rental`, `monsoon-repairs`, whereas `newsletterRepository.ts:26-31` allowlists `vacant-care`, `rental-management`, `maintenance`. All segmented selections silently fall back to `"all"`. No email verification (double opt-in) or outbound campaign delivery. |
| Resident Portal (`/tenant-support`, `/api/tenant-requests`) | **Partially Implemented** | Authenticated `tenant` login, repair request creation with magic-byte-verified photo upload, synced technician & coordinator notes (verified in E2E). | Shows repair tickets only. Missing tenancy summary (lease dates, rent/deposit), payment ledger/receipts, agreement download, and two-way message thread. |
| Property Owner Portal (`/owner`) | **Missing** | `AuthUser.role` defines `"owner"` (`src/lib/auth/session.ts:18`), but no owner routes, owner sign-in flow, or owner-scoped APIs exist. | Owners cannot view properties, inspection reports, repair quotes for approval, agreements, or monthly statements in-app. |
| Agent Role & Workspace (`/agent`) | **Missing** | `users.role` only seeds `tenant` and `admin` (`seedUsers.ts`). | No agent accounts, workload-based assignment, per-agent calendar, or consultation outcome capture UI. |
| Property & Stakeholder Data Model (`properties`, `property_stakeholders`, `tenancies`) | **Missing** | `users.property_reference` and `tenant_requests.property_reference` are free-text strings. | Cannot model multi-property owners, joint co-owners, historical tenancies, or property-level access isolation. |
| Agreements & Digital Signatures | **Missing** | No tables, templates, signing endpoints, or document storage. | Cannot issue, sign, audit, or retain Property Management Agreements or Leave & License Rental Agreements. |
| UPI Payments, Verification & Onboarding Gate | **Missing** | No `invoices` or `payments` tables or reconciliation flows. | Cannot request UPI payment, verify transactions, issue receipts, or gate onboarding on verified agreement + payment. |
| Ongoing Operations (Inspections, Owner Approvals, Monthly Statements, Renewals) | **Missing** | No `inspections`, `owner_approvals`, `expenses`, or `monthly_statements` tables. | Daily property management operations cannot be executed or tracked inside the platform. |
| Transactional Notifications & Scheduled Automation Runner | **Missing** | `crm_follow_up_tasks` and `appointments.reminder_status` are passive DB rows; WhatsApp links require manual clicks. | No email delivery service (SMTP/Resend), no cron/worker for approaching appointments, missed-appointment follow-ups, or lease expiry reminders. |
| External Webhook Mirroring (`webhook.ts`) | **Unverified (Env)** | Code implements 3-attempt backoff retry and `webhook_deliveries` logging. | `CRM_WEBHOOK_URL` / `GOOGLE_APPS_SCRIPT_WEBHOOK_URL` are not configured in `.env.local`; no manual retry button in `/admin` UI yet. |
| First-Party Funnel Analytics (`/api/analytics/event`, `funnelAnalytics.ts`) | **Partially Implemented** | Zero-PII aggregate storage verified (`202`/`400` in E2E) and surfaced in `/admin`. | Only `form_submit`, `booking_completed`, and `newsletter_subscribe` are wired client-side; `page_view`, `cta_click`, `form_start`, `form_abandon`, and `listing_view` are not yet instrumented. |

---

## 3. Security, Data Protection & Operational Reliability Findings

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| SEC-01 | **P0 — Critical** | **Inconsistent CSRF origin validation on legacy admin mutations.** Newer routes (`/api/admin/listings/**`, `/api/admin/crm/appointments/**`, `/api/auth/logout`, `/api/tenant-requests`) enforce `verifySameOrigin`, but older admin mutation routes (`POST/PATCH/DELETE` on `/api/admin/posts/**`, `/api/admin/crm/leads/[id]`, `/enquiries/[id]`, `/callbacks/[id]`, `/residents/**`, `/tasks/[id]`, `/tenant-requests/[id]`) only call `requireAdminApi()`. | `grep` across `src/app/api/admin/**` confirms 9 legacy route handlers omit `requireAdminMutationApi(request)`. |
| SEC-02 | **P0 — Critical** | **No object-level / property-level isolation for Owners or Agents.** Currently only `tenant` (`user_id` on `tenant_requests`) and super-`admin` exist. Adding owners/agents without normalized `property_id` + stakeholder join-table checks risks cross-customer data leakage (IDOR). | `src/lib/db/schema.ts` lacks `properties` and `property_stakeholders` tables. |
| SEC-03 | **P1 — High** | **In-memory rate limiter resets on restart and does not share state across instances.** | `src/lib/api/rateLimit.ts:6` uses a process-local `Map<string, Bucket>`. Acceptable for single-node SQLite VPS, but loses lockout state on deploy/restart. |
| SEC-04 | **P1 — High** | **No automated SQLite backup, encryption-at-rest policy, or recovery drill.** `data/ibhan.db` and `data/uploads/` sit on local disk with no scheduled backup script or retention policy. | `src/lib/db/client.ts` opens local file only; no backup job exists. |
| SEC-05 | **P1 — High** | **No user data export or deletion workflow (India DPDP Act 2023 readiness).** Privacy notice promises correction/removal on email request, but no admin tool exists to anonymise/delete a lead or resident record cleanly while preserving statutory agreement/payment audit records. | `src/app/privacy/page.tsx:76-87`; no erasure endpoint in `/api/admin/**`. |
| SEC-06 | **P2 — Medium** | **Session cookie `Secure` flag depends on request protocol/header.** Safe behind TLS-terminating reverse proxy (`x-forwarded-proto: https`), but must be verified in production deployment config; session TTL is 30 days with no idle timeout or "sign out all devices" button. | `src/lib/auth/session.ts:9,130-140`. |
| SEC-07 | **P2 — Medium** | **Confirmed no historical data exposure & clean dependencies.** `.env.local` and `data/*.db` are gitignored and untracked; `npm audit --omit=dev` reports `0` vulnerabilities; file uploads enforce magic-byte verification (`validation.ts:68-97`). | `git ls-files`, `npm audit --omit=dev`, `src/app/api/tenant-requests/route.ts`. |

---

## 4. Summary of Hardcoded Values & Duplication

1. **Hardcoded coordinator names** in `src/lib/crm/workflowEngine.ts:107-125` instead of DB-backed `users` (`role = 'agent'`) + configurable locality/service routing rules.
2. **Hardcoded sample statements** in `src/components/sections/EditorialStatement.tsx` (acceptable as public marketing illustration, must remain clearly distinct from live owner portal statements).
3. **Duplicated lead tables:** `owner_enquiries` and `callback_requests` duplicate `crm_leads`; new forms should write solely to `crm_leads`, with legacy tables kept read-only/archived for historical records.
4. **Hardcoded contact/office defaults** in `src/config/site.ts` (already env-overridable via `NEXT_PUBLIC_*`, which is good).
