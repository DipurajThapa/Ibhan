# 03 — Prioritised Development Backlog

> **Historical document notice (17 December 2026):** This audit, specification or plan reflects the earlier 16 December baseline. Several items listed as missing have since been implemented. It remains useful for rationale, but is not a current feature or launch checklist. See [current implementation and readiness](../CURRENT_STATUS.md).

**Prioritisation Lens:** Revenue-first — shortest reliable path to completing all three commercial transactions (Owner Acquisition → Signed Agreement & Verified Payment → Active Service; Tenant Acquisition → Visit & Rental Agreement → Onboarding; Ongoing Property Management → Inspection, Repair Approval & Monthly Statement).

**Effort Assumptions:** Estimates assume 1 full-stack developer (or coding agent with human review) working in the existing Next.js 16 + SQLite codebase without rewrites or unnecessary external infrastructure.

---

## P0 — Critical (Security, Data Integrity & Confirmed Defects)

| ID | Item | Current State & Evidence | Business Problem | Minimum Sufficient Solution | Dependencies | Est. Effort | Acceptance Criteria & Verification |
|---|---|---|---|---|---|---|---|
| **P0-1** | **Enforce CSRF origin checks on all legacy admin mutations** | 9 older `/api/admin/**` mutating routes call `requireAdminApi()` without `verifySameOrigin` (Audit `SEC-01`). | Cross-site requests could mutate CRM leads, posts, or resident accounts if cookie policies are weakened. | Replace `requireAdminApi()` with `requireAdminMutationApi(request)` on all `POST`/`PATCH`/`DELETE` admin handlers. | None | 0.5 day | Cross-origin `POST/PATCH/DELETE` to any `/api/admin/**` route returns `403` and logs `csrf_blocked` in Playwright test. |
| **P0-2** | **Fix Newsletter topic segmentation mismatch** | `NewsletterSignupSection.tsx` sends `vacant-nri`, `rental`, `monsoon-repairs`, while `newsletterRepository.ts:26-31` only allows `vacant-care`, `rental-management`, `maintenance`. | All subscriber topic preferences silently collapse to `"all"`, breaking newsletter segmentation. | Align option values and `ALLOWED_TOPICS` to one shared constant in `src/lib/blog/types.ts` (or `newsletterRepository.ts`). | None | 0.25 day | Subscribing with each topic persists the exact chosen segment in `newsletter_subscribers.topic_interest` (E2E verified). |
| **P0-3** | **Normalised Core Schema (`properties`, `property_stakeholders`, `tenancies`) & Object-Level RBAC** | Properties are free-text strings (`users.property_reference`); no `owner` or `agent` access boundaries exist (`SEC-02`). | Cannot safely support multi-property owners, co-owners, agents, or sequential tenancies without IDOR risk. | Add `properties`, `property_stakeholders`, and `tenancies` tables + shared `assertPropertyAccess(user, propertyId)` helper; backfill existing resident `property_reference`. | None | 1.5–2 days | Owner/agent/tenant API queries fail with `403` for any `property_id` not linked in `property_stakeholders` (automated RBAC tests). |
| **P0-4** | **SQLite Backup Script & Admin Failed-Job / Webhook Recovery** | No DB backup script (`SEC-04`); `webhook_deliveries` has no retry UI in `/admin`. | Risk of unrecoverable local DB loss and silent webhook/notification drops. | Add daily hot-backup script (`sqlite3 .backup` / Node `backup()`) with 14-day retention + Admin "Retry failed delivery" button. | None | 1 day | Backup script produces restorable `.db` copy; failed webhook/job can be retried from `/admin` with status update. |

---

## P1 — Essential (Required for Commercial Launch & Revenue)

| ID | Item | Current State & Evidence | Business Problem | Minimum Sufficient Solution | Dependencies | Est. Effort | Acceptance Criteria & Verification |
|---|---|---|---|---|---|---|---|
| **P1-1** | **Transactional Email & Idempotent Event Dispatcher** | No outbound email sender; `appointments.reminder_status` and `crm_follow_up_tasks` are passive DB rows. | Customers do not receive automatic enquiry acks, booking confirmations, reminders, signing links, or receipts. | Add `automation_jobs` table (`idempotency_key UNIQUE`), `src/lib/notifications/email.ts` (Resend / SES adapter with local dev sink), and a cron-triggered `/api/internal/run-jobs` worker (protected by bearer secret). | P0-3 | 2–3 days | Enquiry, booking, and reminders dispatch once (no duplicates on rerun); failed sends retry 3× and surface in `/admin`. |
| **P1-2** | **Agent Role, Rule-Based Assignment & Per-Agent Availability** | Coordinators are hardcoded strings (`workflowEngine.ts:107-125`); appointments use a single global slot pool. | Multiple coordinators cannot manage separate schedules or workloads; agents have no workspace. | Add `role = 'agent'` user management, `agent_routing_rules(locality, service_type, agent_id)`, per-agent slot conflict checks, manual override, and `/agent` workspace. | P0-3, P1-1 | 2–3 days | New leads/appointments auto-assign to matching lowest-load agent; customer & agent receive email; admin can reassign. |
| **P1-3** | **Appointment Self-Service Reschedule / Cancel & Consultation Notes** | Customers cannot reschedule/cancel booked slots; agents have no structured consultation form. | Manual phone churn for reschedules; consultation outcomes lost in free-text notes. | Add signed token link (`/appointments/manage?token=...`) to reschedule/cancel; add `consultations` table & structured outcome form in `/agent` and `/admin`. | P1-1, P1-2 | 1.5–2 days | Customer reschedules slot without creating duplicate lead; missed slot spawns follow-up task; agent logs consultation outcome. |
| **P1-4** | **Version-Controlled Agreements & Digital Acceptance** | Missing completely. | Cannot legally formalise Property Management or Leave & License engagements online. | Add `agreement_templates` (versioned Markdown/HTML) and `agreements` tables; tokenised signing page recording signer name, email, timestamp, IP, SHA-256 document hash, and immutable HTML/PDF archive. | P0-3, P1-1 | 2.5–3 days | Issued agreement populates customer/property fields; customer signs online; signed copy is immutable and downloadable by authorised parties only. |
| **P1-5** | **UPI Payment Requests, Manual Verification, Receipts & Onboarding Gate** | Missing completely. | No way to collect/verify onboarding fees or deposits, or block service activation before payment. | Add `payments` table (`requested → reference_submitted → verified`), UPI QR/`upi://pay` link generator, customer UTR submission (never auto-confirms), Admin verification + receipt PDF/HTML, and hard onboarding gate (`signed` + `verified`, or audited exception). | P1-4 | 2–3 days | Submitting a UTR does NOT unlock onboarding; Admin verification issues receipt, unlocks onboarding, and spawns checklist tasks. |
| **P1-6** | **Lead-to-Customer Conversion & Onboarding Checklist Tracker** | Winning a lead only creates a single text task (`workflowEngine.ts:640`). | Manual re-entry of owner/property data; missed keys, society gate letters, or baseline inspections. | "Convert to Active Owner" action creates/links `users(role='owner')` + `properties` + `onboarding_tasks` (keys, society letter, baseline inspection, welcome pack) from existing lead data. | P0-3, P1-5 | 1.5–2 days | Zero duplicate data entry; onboarding progress tracked to 100% completion before property flips to `active`. |
| **P1-7** | **Rental Visit Outcomes, Tenant Applications & Owner Approval** | `/rentals/[slug]` books visits, but has no photo picker in admin, no applications, and no owner approval step. | Cannot convert rental visits into screened, owner-approved tenancies or prevent double-booking a flat. | Add photo picker to Admin Listings form; add `rental_applications` (ID/work proof upload with magic-byte check), `hold_pending_approval` listing state, owner approval action, and tenant onboarding → `tenancies` + Resident Portal login. | P0-3, P1-4, P1-5 | 3–4 days | Prospect visits → applies → owner approves → listing held → agreement signed & deposit verified → tenant onboarded and listing marked `rented`. |
| **P1-8** | **Ongoing Operations & Property Owner Portal (`/owner`)** | No `/owner` portal; no inspections, expense approvals, or monthly statements. | Onboarded owners have no self-service view of visit photos, repair quotes, approvals, or monthly statements. | Build `/owner` portal + `inspections` (digital checklist + photos), `owner_approvals` (quote approve/reject), `property_expenses`, and `monthly_statements` (auto-compiled, admin-approved, emailed). Enhance `/tenant-support` with tenancy summary & payment log. | P0-3, P1-1, P1-6 | 4–5 days | Agent logs inspection → owner views photos in `/owner`; repair quote → owner approves → monthly statement compiled, approved by admin, and emailed to owner. |

---

## P2 — Operational Improvement (Post-Launch Efficiency)

| ID | Item | Minimum Sufficient Solution | Dependencies | Est. Effort |
|---|---|---|---|---|
| **P2-1** | **Automated Lease & Agreement Expiry Reminders (60/30/15 days)** | Scheduled job scanning `tenancies.end_date` and `agreements.end_date` via `automation_jobs`. | P1-1, P1-7 | 1 day |
| **P2-2** | **DPDP Act 2023 Self-Service / Admin Data Export & Erasure Tool** | Admin action to export a contact's records (JSON) or anonymise PII on non-statutory lead/subscriber rows while retaining signed agreement/tax audit records. | P0-3 | 1–1.5 days |
| **P2-3** | **Deprecate Duplicate Legacy Form Tables (`owner_enquiries`, `callback_requests`)** | Route `/api/enquiries` and `/api/callbacks` directly into `crm_leads` only; keep historical records read-only to remove `statusSync.ts` complexity. | None | 1 day |
| **P2-4** | **Complete Funnel Instrumentation & Conversion Reporting** | Wire `page_view`, `cta_click`, `form_start`, `form_abandon`, and `listing_view` into existing `/api/analytics/event`; add drop-off funnel chart in `/admin`. | None | 1 day |
| **P2-5** | **Calendar ICS Invites / Google Calendar Sync** | Attach `.ics` calendar file to every appointment confirmation email (zero API cost/maintenance); evaluate two-way Google Calendar API only if >3 agents. | P1-1, P1-2 | 0.5–1 day |
| **P2-6** | **Automated UPI Payment Gateway Reconciliation (Razorpay / Cashfree)** | Add signed webhook handler to auto-verify UPI payments when transaction volume justifies ~2% gateway fees. | P1-5 | 2 days |

---

## P3 — Future Enhancement (Scale-Driven Optional Capabilities)

| ID | Item | When to Build | Notes & Compliance |
|---|---|---|---|
| **P3-1** | **WhatsApp Business Cloud API (Automated Templates)** | >50 active managed properties or >150 leads/month. | Requires Meta Business verification, approved utility templates, per-conversation fee, and explicit opt-in consent. |
| **P3-2** | **Aadhaar eSign / eMudhra Legal e-Signature Integration** | When Leave & License agreements require statutory e-stamping/Aadhaar eSign in-app. | Pay-per-signature API (~₹15–₹40/doc); IT Act 2000 Section 3A compliant. |
| **P3-3** | **AI-Assisted Consultation Call Transcription & Summary** | >100 consultations/month. | Requires explicit verbal/written recording consent, Indian data residency review, and manual-note fallback. |
| **P3-4** | **Postgres Migration & Multi-Region Deployment** | >1,000 active properties or multi-city expansion beyond Kolkata. | SQLite WAL handles tens of thousands of daily reads/writes cleanly for Joka/Kolkata operations. |

---

## Technology & Integration Decision Matrix

| Capability | Existing Support | Recommended First-Release Approach | External Provider Needed Now? | Fallback if Unavailable |
|---|---|---|---|---|
| **Email Delivery** | None | Transactional email API (**Resend** or **AWS SES Mumbai `ap-south-1`** — free/low-cost tier) | **Yes (P1-1)** | Failed jobs queued in `automation_jobs` with Admin manual retry & WhatsApp link. |
| **Calendar Sync** | Slot DB only | Native slot DB + **`.ics` email attachment** | **No** (Google Calendar API deferred to P2-5) | Slots remain authoritative in SQLite. |
| **Digital Signatures** | None | Native **IT Act 2000 electronic acceptance** (tokenised link, signer consent, timestamp, IP, SHA-256 hash, immutable archive) | **No** (Aadhaar eSign deferred to P3-2) | Printable PDF upload of wet-signed copy by admin. |
| **UPI Payments** | None | Native **UPI QR / `upi://pay` deep link + Admin bank-statement verification** | **No** (Razorpay/Cashfree deferred to P2-6) | Manual NEFT/IMPS/UPI reference logged and verified by admin. |
| **WhatsApp Messaging** | Click-to-chat links | Keep **pre-filled `wa.me` links** + Email for automation | **No** (Cloud API deferred to P3-1) | Email + in-app portal notifications remain primary. |
| **Call Transcription** | None | **Manual structured consultation notes** | **No** (AI deferred to P3-3) | Always manual-first. |
| **Database & Queue** | SQLite WAL | Keep **SQLite WAL** + `automation_jobs` table + OS/cron trigger | **No** (no Redis/microservices) | Local hot backup + manual job trigger in `/admin`. |
