# 04 — Modular Implementation Plan

> **Historical document notice (17 December 2026):** This audit, specification or plan reflects the earlier 16 December baseline. Several items listed as missing have since been implemented. It remains useful for rationale, but is not a current feature or launch checklist. See [current implementation and readiness](../CURRENT_STATUS.md).

**Guiding Principle:** Six dependency-ordered modules. Each completed module delivers standalone, verifiable business value without waiting for subsequent modules. Security controls, notifications, and error handling are built inside every module rather than deferred.

---

## Dependency Overview

```mermaid
flowchart LR
  M1["Module 1: Foundation & Security"] --> M2["Module 2: Acquisition & Scheduling"]
  M2 --> M3["Module 3: Conversion, Agreements & Payments"]
  M3 --> M4["Module 4: Rental Lifecycle & Tenant Onboarding"]
  M3 --> M5["Module 5: Ongoing Operations & Owner Portal"]
  M4 --> M5
  M5 --> M6["Module 6: Optimisation & Scale (P2/P3)"]
```

---

## Module 1 — Foundation: Security, Core Data Model & Reliability

- **Scope:** Backlog items `P0-1`, `P0-2`, `P0-3`, `P0-4`.
- **Exclusions:** No UI redesigns, no external email/payment providers yet.
- **Dependencies:** None.
- **Data & Business Rules:**
  - Add tables: `properties`, `property_stakeholders`, `tenancies`, `automation_jobs`.
  - Add shared `assertPropertyAccess(user, propertyId)` and enforce `requireAdminMutationApi(request)` on all remaining mutating `/api/admin/**` routes.
  - Align `NewsletterSignupSection.tsx` topic options with `newsletterRepository.ts` (`ALLOWED_TOPICS`).
  - Add SQLite hot-backup script (`scripts/backup-db.mjs`) and Admin retry action for `webhook_deliveries`.
- **Existing Files to Modify:** `src/lib/db/schema.ts`, `src/app/api/admin/**` (9 legacy mutation handlers), `src/components/sections/NewsletterSignupSection.tsx`, `src/lib/repositories/newsletterRepository.ts`, `src/components/admin/RentalsAndBookingsTab.tsx`.
- **Acceptance Criteria:**
  1. Every mutating `/api/admin/**` route rejects cross-origin requests with `403`.
  2. Newsletter topic segmentation persists exact selected topic in SQLite.
  3. Property-scoped RBAC helper prevents cross-property access (`403`) in unit/API tests.
  4. Backup script produces a valid SQLite copy; failed webhook shows Retry button in `/admin`.
- **Completion Condition:** All existing 9 E2E tests + new Module 1 security/topic tests pass.

---

## Module 2 — Acquisition: Transactional Email, Agent Assignment & Scheduling

- **Scope:** Backlog items `P1-1`, `P1-2`, `P1-3`.
- **Exclusions:** No paid WhatsApp Cloud API, no two-way Google Calendar API.
- **Dependencies:** Module 1 (`automation_jobs`, `users`).
- **Data & Business Rules:**
  - Add `agent_routing_rules` and `consultations` tables; extend `appointments` with `agent_id` and `manage_token` (for self-service reschedule/cancel).
  - Build `src/lib/notifications/email.ts` (Resend/SES adapter + dev console/DB sink) and `/api/internal/run-jobs` cron runner with idempotency keys and 3× retry backoff.
  - Rule-based agent assignment (`locality` + `service_type` + lowest open load) with admin manual override.
  - Add `/agent` workspace (`src/app/agent/page.tsx`) for assigned leads, appointments, consultation outcome capture, and follow-up tasks.
  - Add `/appointments/manage` tokenised page for customer reschedule/cancel.
- **Acceptance Criteria:**
  1. Submitting a lead sends an acknowledgement email (logged in `automation_jobs`), assigns an active agent, and notifies the agent.
  2. Booking a slot prevents per-agent conflicts (`409`), sends confirmation with reschedule link, and dispatches T-24h/T-2h reminders without duplicates on repeated cron runs.
  3. Agent can sign in to `/agent`, see ONLY their assigned leads/appointments, and save a structured consultation outcome + next action.
- **Completion Condition:** Full acquisition & consultation journey verified E2E with zero duplicate notifications.

---

## Module 3 — Conversion: Agreements, Verified UPI Payments & Owner Onboarding

- **Scope:** Backlog items `P1-4`, `P1-5`, `P1-6`.
- **Exclusions:** No Aadhaar eSign API (P3-2) or paid payment gateway (P2-6) in initial release.
- **Dependencies:** Module 1 (`properties`, `property_stakeholders`), Module 2 (email & `/agent`).
- **Data & Business Rules:**
  - Add `agreement_templates`, `agreements`, `payments`, and `onboarding_tasks` tables.
  - Standardised Property Management Agreement template populated from lead/property data; secure tokenised `/agreements/sign/[token]` page captures signer identity, consent checkbox, IP, timestamp, and SHA-256 document hash.
  - UPI payment request generates `upi://pay` link + QR + exact amount + reference; customer submits UTR (`reference_submitted`), **never auto-verified**; Admin verifies against bank statement (`verified`), generating a numbered receipt.
  - **Onboarding Gate:** Property activation blocked unless `agreement.status = 'signed'` AND `payment.status = 'verified'` (or admin override with mandatory reason logged to `security_audit_logs`).
  - Lead-to-customer conversion creates/links `users(role='owner')` + `properties` + onboarding checklist with zero re-entry.
- **Acceptance Criteria:**
  1. Customer signs agreement online → immutable signed record stored → UPI payment request emailed.
  2. Submitting a UTR keeps onboarding locked until Admin verifies payment.
  3. Admin verification issues receipt, unlocks onboarding, converts lead to active owner + property, and creates onboarding tasks.
- **Completion Condition:** Complete Owner Acquisition → Active Customer transaction verified E2E.

---

## Module 4 — Rental Lifecycle: Listings, Visits, Applications, Approvals & Tenant Onboarding

- **Scope:** Backlog item `P1-7`.
- **Exclusions:** No public broker marketplace or sales/resale listings.
- **Dependencies:** Module 1 (`properties`, `tenancies`), Module 3 (`agreements`, `payments`).
- **Data & Business Rules:**
  - Link `rental_listings.property_id` to `properties`; add `hold_pending_approval` status and admin photo picker/upload UI.
  - Add `rental_applications` table (tenant details, occupant info, magic-byte-verified ID & employment proof stored privately outside `public/`).
  - Visit outcome logged in `/agent` → application submitted → owner approves/rejects → listing held → Leave & License agreement signed → deposit/fee verified → `tenancies` created, Resident Portal account provisioned, listing flipped to `rented`.
- **Acceptance Criteria:**
  1. Unverified listings cannot be published (`404` on `/rentals/[slug]`).
  2. Conflicting visit slots or double-commitments on a `hold_pending_approval`/`rented` flat are blocked.
  3. Approved tenant completes agreement + verified deposit → Resident Portal login works immediately and listing automatically moves to `rented`.
- **Completion Condition:** Complete Rental Enquiry → Tenant Onboarding transaction verified E2E.

---

## Module 5 — Service Delivery: Ongoing Operations, Owner Portal & Enhanced Resident Portal

- **Scope:** Backlog item `P1-8`.
- **Exclusions:** No automated accounting/GST ERP integration.
- **Dependencies:** Module 3 (active properties & owners), Module 4 (active tenancies & tenants).
- **Data & Business Rules:**
  - Add `inspections`, `owner_approvals`, `property_expenses`, and `monthly_statements` tables.
  - Build `/owner` portal (`src/app/owner/page.tsx`) strictly scoped via `property_stakeholders`: properties overview, dated inspection checklists & photo reports, pending repair quote approvals (Approve/Reject), signed agreements, payment receipts, and monthly statements.
  - Agent digital inspection form in `/agent` (checklists + photo uploads + meter reading) triggers owner report notification.
  - Maintenance quote attached to `tenant_requests` triggers `owner_approvals` request before paid work starts.
  - Monthly statement compiler aggregates month's inspections, rent status, and approved expenses; Admin reviews and publishes → emailed to owner.
  - Enhance `/tenant-support` to display active tenancy dates, rent payment records, and agreement download alongside repair requests.
- **Acceptance Criteria:**
  1. Owner A cannot view Owner B's properties, inspection photos, or statements (`403`).
  2. Agent completes inspection → owner sees report in `/owner` and receives email notification.
  3. Repair quote submitted → owner approves in `/owner` → monthly statement compiled, admin-approved, and delivered.
- **Completion Condition:** All 3 commercial launch transactions (Owner Acquisition, Tenant Acquisition, Ongoing Property Management) pass E2E.

---

## Module 6 — Optimisation & Scale (Post-Launch P2/P3)

- **Scope:** `P2-1` (lease/agreement expiry reminders), `P2-2` (DPDP data export/erasure tool), `P2-3` (retire legacy `owner_enquiries`/`callback_requests` dual-writes), `P2-4` (full funnel drop-off analytics), `P2-5` (`.ics` calendar invites), and scale-gated P3 items (`P3-1` WhatsApp Cloud API, `P3-2` Aadhaar eSign, `P3-3` AI consultation summary).
- **Dependencies:** Modules 1–5 live and operationally stable.
- **Completion Condition:** Each P2/P3 item ships independently behind explicit business-volume triggers and owner approval.
