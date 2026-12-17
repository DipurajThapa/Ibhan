# 06 — Phased Implementation Roadmap, Testing & Rollback Strategy

> **Historical document notice (17 December 2026):** This is a pre-implementation design and cost snapshot. The current code already contains a Frappe outbox, webhook and communication adapters; a live Frappe, Meta or Exotel connection is still unverified. Recheck product, license and price claims before a deployment decision. See [current implementation and readiness](../CURRENT_STATUS.md).

**Prerequisite Rule:** Do **not** begin Phase 1 Frappe CRM deployment until **Phase 0** pre-launch pilot gates in Ibhan PM are closed and the business hits the adoption trigger (≥ 15–25 active leads/week, ≥ 2–3 sales coordinators, or an explicit operational need for shared WhatsApp/Exotel call logging).

---

## 1. Phased Implementation Specifications

### Phase 0: Ibhan PM Pre-Launch Hardening & Supervised Pilot *(Mandatory Prerequisite)*
- **Scope:** Close P0/P1 readiness items identified in `docs/Independent-readiness-2026-12-16.md`: beneficiary payment controls, complete Admin UI actions (onboarding, handover, statements), off-host encrypted backups, DPDP itemized consent notices, and supervised paid pilot in one Joka society (e.g., Godrej Se7en).
- **Dependencies:** None (existing codebase).
- **Acceptance Criteria:** Non-technical staff complete 1 owner onboarding and 1 rental closure end-to-end via UI without direct API calls; off-host backup restore drill passes.
- **Rollback:** Standard Git revert; no external CRM dependency yet.

### Phase 1: Architecture Validation & Isolated Proof of Concept (PoC)
- **Scope:** Provision isolated staging Frappe CRM instance (`staging-crm.ibhan.in` on Frappe Cloud Private Bench or staging VPS); create custom fields (`custom_ibhan_ref_id` Unique, `custom_lead_type`, `custom_persona`, `custom_locality`, `custom_lead_score`, `custom_priority`, `custom_whatsapp_consent`, `custom_ibhan_admin_url`) via UI/fixtures; test REST API `POST`/`PUT` and outbound HMAC webhook with synthetic payloads.
- **Dependencies:** Phase 0 complete; Frappe staging environment provisioned.
- **Affected Components:** Frappe staging site only; zero changes to production Ibhan PM.
- **Acceptance Criteria:** Synthetic `CRM Lead` created via API, deduplicated via `custom_ibhan_ref_id`, updated in Frappe UI, and signed webhook received & verified by local Ibhan test endpoint.
- **Risks & Rollback:** Risk of Frappe version/API mismatch. Rollback: tear down staging Frappe site (zero production impact).

### Phase 2: Authentication, Permissions & Integration Foundations
- **Scope:** Configure least-privilege Frappe roles (`CRM Integration Service`, `Ibhan Sales Coordinator`, `Ibhan Operations Manager`) with 2FA; add `crm_sync_outbox` and `inbound_webhook_events` tables to Ibhan PM (`src/lib/db/schema.ts`); implement `src/lib/integrations/frappeClient.ts`, outbox worker inside `jobRunner.ts`, and `POST /api/integrations/frappe/webhook` with `timingSafeEqual` HMAC verification; add feature flag `FRAPPE_CRM_ENABLED=false` (default off).
- **Dependencies:** Phase 1 validated.
- **Affected Components:** `schema.ts`, `jobRunner.ts`, new `src/lib/integrations/frappe/` module, `/api/integrations/frappe/webhook/route.ts`, `/admin` integration health widget.
- **Data Changes:** Additive SQLite tables (`crm_sync_outbox`, `inbound_webhook_events`) and additive columns (`frappe_lead_id`, `frappe_deal_id`, `frappe_synced_at`) on `crm_leads`.
- **Acceptance Criteria:** Feature flag off = 0 behavior change; unit/integration tests verify HMAC rejection (`401`), loop prevention (`modified_by != ibhan-sync@ibhan.in`), and exponential backoff retries.
- **Rollback:** Set `FRAPPE_CRM_ENABLED=false`; additive tables remain harmless.

### Phase 3: Lead Capture, CRM Synchronization & Historical Migration
- **Scope:** Wire `captureAndAutomateLead()` in `workflowEngine.ts` to enqueue `crm_sync_outbox` inside the same SQLite transaction; run one-time idempotent migration script (dry-run first) to sync active open `crm_leads` and `crm_contacts` to Frappe CRM; enable nightly reconciliation job.
- **Dependencies:** Phase 2 complete.
- **Affected Components:** `workflowEngine.ts`, `scripts/migrate-leads-to-frappe.mjs`, `jobRunner.ts`.
- **Acceptance Criteria:** 100% of new staging leads appear in Frappe CRM within 10s; Frappe downtime test proves zero website intake errors and full recovery upon restart; zero duplicate leads created on double-submit or retry.
- **Rollback:** Flip `FRAPPE_CRM_ENABLED=false`; Ibhan PM continues capturing and managing leads natively in `/admin`.

### Phase 4: Appointments, Follow-Ups & Conversion Workflows
- **Scope:** Sync Ibhan appointment lifecycle (scheduled, rescheduled, cancelled, visit outcome) as `CRM Task`/Activity on the linked Frappe Lead/Deal; sync Frappe `CRM Lead` / `CRM Deal` stage transitions (`contacted`, `qualified`, `proposal_sent`, `lost` + `lost_reason`) back to Ibhan PM; disable overlapping sales follow-up reminders in Ibhan `jobRunner.ts` via `CRM_AUTOMATION_DELEGATED=true`.
- **Dependencies:** Phase 3 verified.
- **Affected Components:** `appointmentsRepository.ts`, `inbound_webhook_events` handler, `jobRunner.ts`, Frappe CRM Webhook rules.
- **Acceptance Criteria:** Rescheduling/cancelling an appointment in `/appointments/manage` updates Frappe CRM within 10s; closing a lost lead in Frappe updates Ibhan PM and cancels pending automated reminders without duplicate notifications.
- **Rollback:** Set `CRM_AUTOMATION_DELEGATED=false` and disable Frappe outbound webhooks; Ibhan PM resumes native reminders.

### Phase 5: Customer Onboarding & Operational Handovers
- **Scope:** Push read-only commercial milestones (`agreement_issued`, `agreement_signed`, `payment_verified`, `property_onboarded`, `tenancy_active`) from Ibhan PM to Frappe `CRM Deal`; add contextual deep links (`Open in Ibhan Operations` ↔ `Open in Frappe CRM`) and apply Ibhan brand theme to Frappe CRM.
- **Dependencies:** Phase 4 verified.
- **Affected Components:** `agreementsRepository.ts`, `paymentsRepository.ts`, `onboardingRepository.ts`, `rentalWorkflowRepository.ts`, Frappe CRM custom fields & theme.
- **Acceptance Criteria:** Signed agreement + verified payment automatically advance Frappe `CRM Deal` to `Won`; Frappe users **cannot** manually forge `payment_verified` or `tenancy_active` back into Ibhan PM; confidential unit numbers & owner JSON never appear in public or unauthorized CRM fields.
- **Rollback:** Disable milestone sync hooks; operational records remain intact in Ibhan PM.

### Phase 6: Omnichannel Automation, Reporting & Approved Modules
- **Scope:** Connect IMAP/SMTP email sync, `frappe_whatsapp` (Meta Cloud API with pre-approved templates and strict `custom_whatsapp_consent = 1` check), optional Exotel telephony (`CRM Call Log`), and configure native Frappe CRM KPI dashboards (source attribution, 2h SLA response time, conversion funnel, overdue tasks).
- **Dependencies:** Phase 5 live; Meta Business verification & approved WhatsApp templates; consent withdrawal sync verified.
- **Affected Components:** Frappe Bench (`frappe_whatsapp` app), Meta Cloud API webhooks, Exotel settings, Frappe Dashboards.
- **Acceptance Criteria:** Consent-gated WhatsApp messages and inbound replies log cleanly on `CRM Lead`/`CRM Deal`; revoking consent on `ibhan.in` blocks outbound WhatsApp in Frappe within 10s; KPI dashboards match SQLite reconciliation counts within 100% accuracy.
- **Rollback:** Disable `frappe_whatsapp` / Exotel connectors; revert to manual `wa.me` links and Resend email.

### Phase 7: Security, Performance, E2E Testing & Production Readiness
- **Scope:** Full synthetic E2E test campaign across Ibhan PM + Frappe CRM, security & RBAC penetration checks, load/failure-injection testing (CRM outage + replay), backup & restore drill for both SQLite and MariaDB, staff training, and controlled production cutover.
- **Dependencies:** Phases 1–6 complete.
- **Acceptance Criteria:** All 10 observable acceptance tests in Section 2 pass with zero P0/P1 defects; documented runbook and rollback drill signed off.

---

## 2. Observable Testing & Acceptance Criteria

*All tests MUST run in isolated staging environments using synthetic data, dummy payment references, and sandboxed email/WhatsApp endpoints.*

| # | Test Requirement | Observable Test Procedure | Pass Criteria |
| --- | --- | --- | --- |
| **T1** | **Website enquiries reach CRM without data loss** | Submit 10 synthetic leads across all `lead_type` variants via `/contact`, `/property-management`, `/rentals/[slug]`. | 10/10 rows in Ibhan `crm_leads` AND 10/10 matching `CRM Lead` records in Frappe with identical `custom_ibhan_ref_id`, score, and routing within 10s. |
| **T2** | **Duplicate submissions do not create duplicate records** | Submit identical phone + locality + lead type twice within 5 minutes; also replay the same `crm_sync_outbox` job 3 times. | Exactly **1** `crm_leads` row in Ibhan and **1** `CRM Lead` in Frappe; merged note logged; zero duplicate follow-up tasks. |
| **T3** | **Customer info remains consistent across systems** | Update lead stage & coordinator in Frappe; update email/consent in Ibhan PM; run nightly reconciliation check. | Both systems converge to expected field-level SoR values; zero infinite webhook echo loops (`inbound_webhook_events` count = 1). |
| **T4** | **Appointment create, reschedule & cancel work** | Book visit on `/rentals/[slug]`, reschedule via `/appointments/manage`, then cancel. | Slot locks/releases properly in Ibhan; Frappe `CRM Task` reflects exact final date/slot/cancelled status; cancelled reminders do not fire. |
| **T5** | **Follow-ups & reminders execute without duplication** | Trigger `/api/internal/run-jobs` twice concurrently with `CRM_AUTOMATION_DELEGATED=true` and simulate an unattended lead. | Zero duplicate reminder emails/tasks; Frappe handles sales follow-up while Ibhan handles appointment/agreement reminders cleanly. |
| **T6** | **Converted leads transition into ops workflows** | Issue agreement, sign via `/agreements/sign/[token]`, verify synthetic payment, convert owner & close rental deal. | Ibhan creates `properties`/`tenancies`/`handover_checklists`; Frappe `CRM Deal` transitions to `Won` with read-only link to Ibhan Operations. |
| **T7** | **Unauthorized users cannot access confidential data** | Attempt to access `/api/admin/*`, `/owner`, `/api/integrations/frappe/webhook` (bad HMAC), and Frappe Desk as tenant/owner/anonymous/unassigned coordinator. | All unauthorized requests return `401`/`403`; public listing API omits `confidential_owner_json` and redacts unit/phone numbers; `security_audit_logs` records denials. |
| **T8** | **Integration failures are logged & recoverable** | Stop/block Frappe staging endpoint, submit 5 website enquiries, verify visitor UX, restore Frappe, run outbox worker. | Website returns `200 OK` immediately for all 5 enquiries; outbox logs failures; upon restore, all 5 sync automatically with 0 duplicates. |
| **T9** | **Existing website functionality unaffected** | Run `npm run build`, `npm run lint`, `npx tsc --noEmit`, `npm run check:site`, and Playwright suite (`npx playwright test`). | 0 build/lint/TS errors; 100% Playwright tests pass; public JS bundle remains ≤ 230 KB budget; `/robots.txt` & `/sitemap.xml` intact. |
| **T10** | **Backup, restoration & rollback viable** | Run encrypted backups of Ibhan SQLite + uploads and Frappe DB; restore both into clean staging containers; toggle `FRAPPE_CRM_ENABLED=false`. | Restored apps pass integrity checks and login; disabling feature flag cleanly falls back to native Ibhan `/admin` CRM without downtime. |

---

## 3. Verification Status: Verified vs. Assumptions

- **Verified from Codebase:** Next.js 16.5.1 / React 19.3.1 / Node 24 `node:sqlite` stack; 32 tables, 19 pages, 64 API routes; `workflowEngine.ts` scoring/routing/dedup; `jobRunner.ts` idempotent queue; `webhook.ts` retry logging; `propertyAccess.ts` RBAC; `rentalListingsRepository.ts` public redaction; `backup-db.mjs` `VACUUM INTO` snapshot; and pre-production readiness gaps in `docs/Independent-readiness-2026-12-16.md`.
- **Verified from Official Docs / Public Repos:** Frappe Framework (MIT), Frappe CRM (AGPL-3.0), ERPNext (GPL-3.0), REST API (`/api/resource/*`, token auth), HMAC-SHA256 webhooks (`X-Frappe-Webhook-Signature`), `frappe_whatsapp` 24h Meta Cloud API constraints, and India DPDP Rules 2025 staggered commencement.
- **Assumptions / Untested Until Phase 1 PoC:** Exact Frappe CRM minor version field names on the target Frappe Cloud bench (e.g., whether `CRM Lead` uses `mobile_no` vs `phone` on the deployed branch), actual Meta Business verification lead time for `frappe_whatsapp`, Exotel India KYC/DLT onboarding timeline, and real-world Joka coordinator adoption speed.

---

## 4. Critical Self-Review Findings (Pre-Finalization Audit)

Before finalizing this strategy, the design was critically stress-tested against six failure modes:
1. **Premature Complexity:** Deploying Frappe CRM before Ibhan PM has paying pilot customers would double hosting and engineering effort without proven lead volume. **Mitigation:** Enforced **Phase 0 Prerequisite** and quantitative **Conditional Go** triggers.
2. **Duplicate CRM & Automation Drift:** Running both Ibhan's built-in CRM follow-ups and Frappe CRM's notifications would spam customers. **Mitigation:** Strict single-owner matrix (`CRM_AUTOMATION_DELEGATED` feature flag) and field-level SoR rules.
3. **Sync Loops & Duplicate Records:** Bi-directional webhooks easily cause infinite loops or duplicate leads. **Mitigation:** `doc.modified_by != "ibhan-sync@ibhan.in"` webhook guard, `custom_ibhan_ref_id` Unique constraint, and `inbound_webhook_events` deduplication.
4. **Confidential Data Leakage:** Syncing `confidential_owner_json`, exact flat numbers, or raw legal/payment records into CRM increases blast radius. **Mitigation:** Confidential operational/legal data stays strictly in Ibhan PM; Frappe receives only summary status and deep links.
5. **AGPL-3.0 Licensing Exposure:** Customizing Frappe CRM for an external customer portal would trigger AGPL network disclosure obligations. **Mitigation:** Zero external customer access to Frappe CRM and zero core source modifications.
6. **Over-adopting Ecosystem Apps:** Installing ERPNext, Helpdesk, Insights, Drive, and Builder together would bloat RAM (8+ GB), break working Next.js SEO/portals, and create massive maintenance debt. **Mitigation:** Strictly scope adoption to **Frappe CRM + `frappe_whatsapp`** only; classify Helpdesk, Insights, and ERPNext as **Consider Later**, and Drive/Builder as **Not Required**.
