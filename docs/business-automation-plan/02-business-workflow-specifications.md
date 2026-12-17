# 02 — Business Workflow Specifications

> **Historical document notice (17 December 2026):** This audit, specification or plan reflects the earlier 16 December baseline. Several items listed as missing have since been implemented. It remains useful for rationale, but is not a current feature or launch checklist. See [current implementation and readiness](../CURRENT_STATUS.md).

**Scope:** Commercial operating workflows for Ibhan Property Management (Property Management, Rental Management, and Rental Brokerage in Joka, Kolkata). Sales and resale are excluded.

---

## 1. Core Domain Model (Single Source of Truth)

To eliminate free-text property references and duplicate records across owner acquisition, tenant acquisition, and ongoing management, introduce these normalised core entities alongside existing tables:

```mermaid
erDiagram
  USERS ||--o{ PROPERTY_STAKEHOLDERS : "has access to"
  PROPERTIES ||--o{ PROPERTY_STAKEHOLDERS : "owned/managed by"
  CRM_LEADS ||--o{ APPOINTMENTS : "books"
  CRM_LEADS ||--o| PROPERTIES : "converts to"
  PROPERTIES ||--o{ RENTAL_LISTINGS : "listed as"
  RENTAL_LISTINGS ||--o{ RENTAL_APPLICATIONS : "receives"
  PROPERTIES ||--o{ TENANCIES : "occupied under"
  PROPERTIES ||--o{ AGREEMENTS : "governed by"
  AGREEMENTS ||--o{ PAYMENTS : "requires"
  PROPERTIES ||--o{ INSPECTIONS : "audited via"
  PROPERTIES ||--o{ OWNER_APPROVALS : "expense approval"
  PROPERTIES ||--o{ MONTHLY_STATEMENTS : "summarised in"
```

- **Roles (`users.role`):** `admin`, `agent`, `owner`, `tenant`.
- **Multi-property & co-owner support:** `property_stakeholders(property_id, user_id, stakeholder_role ['primary_owner' | 'co_owner' | 'assigned_agent' | 'active_tenant'], can_approve_expenses, active)` enforces strict object-level RBAC. An owner can hold multiple properties; a property can have co-owners and sequential tenancies over time.
- **No duplicate lead-to-customer entry:** Converting a `crm_leads` record (`stage = 'won'`) creates or links a `users(role='owner')` + `properties` record directly from the lead's verified fields (`converted_user_id`, `converted_property_id`).

---

## 2. Journey A — Property Owner Acquisition & Conversion

**Lifecycle:** `Enquiry → Qualification → Appointment → Agent Assignment → Consultation → Follow-up → Agreement → Verified Payment → Onboarding → Active Management`

| Stage | Lead / Record State | Owner / Actor | Business Rules & Guardrails |
|---|---|---|---|
| 1. Lead Capture | `crm_leads.stage = 'new'` | Automated | Short form captures name, phone, locality, need. Normalised 10-digit phone + email deduplication links returning contacts instead of losing history. Captures UTM source. |
| 2. Qualification | `contacted` → `qualified` | Agent / Admin | Rule-based score (`0–100`) sets priority; human verifies ownership, society, flat condition, and service package (`vacant_care` / `occupied_support` / `rental_management`). |
| 3. Appointment Booking | `appointments.status = 'scheduled'` | Customer (Self-serve) | Shows genuine per-agent Mon–Sat availability. Prevents double-booking transactionally (`409`). Immediate email/in-app confirmation with reschedule/cancel token link. |
| 4. Agent Assignment | `crm_leads.assigned_agent_id` | Rule-based + Manual override | Assigns active agent matching `(locality, service_type)` with lowest open appointment/lead load. Admin can reassign at any time. Notifies both customer and agent. |
| 5. Consultation & Follow-up | `consultations` record | Agent (Human-led) | Agent logs structured outcome: property details, requirements, objections, quoted package, next action, and follow-up date. Optional AI call summary (P3, explicit recording consent required) never replaces manual notes. |
| 6. Agreement Issuance & Signing | `agreements.status`: `draft → issued → signed` | Template + Customer action | Version-controlled Property Management Agreement populated from lead/property data. Secure tokenised review link records signer name, timestamp, IP, document hash, and explicit acceptance (or Aadhaar eSign/eMudhra in P2). Immutable PDF/HTML snapshot stored. |
| 7. Payment Request & Verification | `payments.status`: `requested → reference_submitted → verified` | Customer + Admin/Finance | Generates UPI payment request (`upi://pay` deep link + QR + exact amount + reference). **Hard rule:** customer-submitted UTR/screenshot moves status to `reference_submitted` only—never auto-confirms. Admin verifies against bank statement (or verified gateway webhook) to mark `verified` and issue numbered receipt. |
| 8. Onboarding Gate | `onboarding_checklists` | Automated tasks + Human checkpoints | **Hard rule:** Active service activation requires `agreement.status = 'signed'` AND `payment.status = 'verified'` (or an admin-recorded exception with mandatory reason in `security_audit_logs`). Auto-creates onboarding tasks: owner portal account, property registration, key custody receipt, society gate letter, baseline inspection, welcome pack. |

---

## 3. Journey B — Rental Enquiry & Tenant Acquisition

**Lifecycle:** `Property Discovery → Rental Enquiry → Qualification → Visit Booking → Agent Assignment → Property Visit → Application → Owner Approval → Rental Agreement → Verified Payment → Tenant Onboarding`

1. **Listing Governance:** Only `verified = 1 AND status = 'published'` listings appear on `/rentals` and `/rentals/[slug]`. States: `draft → published → hold_pending_approval → rented → archived`.
2. **Enquiry & Visit:** Prospective tenant either registers a requirement (`/rentals`) or books a guided visit (`/rentals/[slug]`). Visit booking checks both agent availability AND property slot conflicts.
3. **Visit Outcome:** Agent marks visit `completed` / `no_show` and logs tenant interest & feedback.
4. **Application & Screening (`rental_applications`):** Interested tenant submits ID proof, employment/study proof, occupant count, and proposed move-in date. Magic-byte verified private document storage.
5. **Owner Approval:** Admin/Agent submits screened applicant summary to the property owner (`owner_approvals`). Listing moves to `hold_pending_approval` while an approved offer is active, preventing conflicting commitments.
6. **Rental Agreement & Payment Verification:** Leave & License agreement issued for owner + tenant acceptance; security deposit / placement fee verified before key handover.
7. **Tenant Onboarding:** Creates `tenancies` record, activates `users(role='tenant')` linked via `property_stakeholders`, sets listing to `rented`, logs move-in photo inventory and meter reading, sends Resident Portal credentials.

---

## 4. Journey C — Ongoing Property & Tenant Management

Once `properties.status = 'active'`, daily operations run from the agreed service package (`visit_frequency`: `fortnightly | monthly | quarterly`):

- **Scheduled Inspections (`inspections`):** Auto-scheduled per service package. Agent completes digital room checklist (ventilation, taps/flushes, damp/monsoon drains, locks, electricity meter reading) and uploads dated photos. Publishing notifies the owner.
- **Maintenance & Owner Approvals (`tenant_requests` + `owner_approvals`):** Resident or agent logs fault → agent inspects and attaches itemised written quote → if cost > ₹0 (or above pre-authorised threshold), creates `owner_approvals` request → owner approves/rejects in Owner Portal (or email link) → technician work supervised → before/after photos + vendor bill uploaded.
- **Rent & Expense Ledger (`payments`, `property_expenses`):** Tracks rent due dates (paid directly to owner's bank/NRO), management fees, approved repair invoices, and utility/society reminders.
- **Monthly Owner Reports (`monthly_statements`):** Compiled automatically from that month's completed inspections, approved expenses, rent status, and meter readings; **human-reviewed by admin** before publishing and notifying the owner.
- **Renewals & Handover:** Automated reminders at 60, 30, and 15 days before `tenancies.end_date` or `agreements.end_date`. Move-out triggers exit photo inventory, deposit settlement record, and transition back to `vacant_care` or `published` rental.

---

## 5. Event-Driven Workflow Automation Matrix

All automations run through a single reusable `dispatchBusinessEvent(eventType, entityId, payload)` dispatcher backed by an idempotent `automation_jobs` table (`idempotency_key UNIQUE`) so retries never send duplicate messages.

| Business Event | Trigger | Conditions | Action | Recipient | Timing | Success Criteria | Failure Handling | Stop Conditions |
|---|---|---|---|---|---|---|---|---|
| Enquiry received | `POST /api/leads` | Valid lead saved | Send acknowledgement email; score & route lead; create 2-hr SLA task | Customer + Assigned Agent | Immediate | `email_sent` + task created | Retry 3× backoff; log in `automation_jobs` (`failed`) | Lead marked `lost` |
| Appointment booked | `POST /api/appointments` | Slot free & saved | Send confirmation + reschedule/cancel link; initiate agent assignment | Customer + Agent | Immediate | Confirmation logged | Retry 3×; alert admin queue | Appointment `cancelled` |
| Agent assigned | `assigned_agent_id` set | Agent active | Send agent intro (name, phone, slot) to customer; notify agent | Customer + Agent | Immediate | Both notifications logged | Retry 3×; fallback in-app alert | Reassigned or closed |
| Appointment approaching | Scheduled cron | `status IN ('scheduled','confirmed')` | Send 24-hr and 2-hr reminders | Customer + Agent | T-24h, T-2h | `reminder_status = 'sent'` | Retry 2×; flag in Admin Operations | Cancelled / completed |
| Appointment missed | Scheduled cron | Past slot + still `scheduled` | Create reschedule follow-up task; send polite reschedule link | Agent + Customer | T+2h | Task created + link sent | Log failure for manual call | Rescheduled or `lost` |
| Consultation completed | Agent saves outcome | Outcome recorded | Log summary; schedule follow-up task or trigger agreement draft | Agent + Admin | Immediate | Next action & due date set | Validation error on UI | Lead `won` or `lost` |
| Agreement issued | Admin issues doc | Template populated | Send secure signing link | Owner / Tenant | Immediate | Link token active & emailed | Retry 3×; allow manual link copy | Signed or voided |
| Agreement signed | Signer submits consent | Valid token + consent | Store signed hash/PDF; send confirmation + UPI payment request | Customer + Admin | Immediate | Signed record immutable | Alert admin if PDF/email fails | Voided |
| Payment verified | Admin/webhook verifies | Amount & ref match | Issue receipt; unlock & spawn onboarding checklist tasks | Customer + Agent | Immediate | Receipt saved; tasks active | Keep onboarding locked; log error | Refunded / voided |
| Customer onboarded | All onboarding tasks done | Agreement + payment verified | Activate property & inspection schedule; send welcome email | Owner / Tenant | Immediate | `properties.status = 'active'` | Alert admin of incomplete tasks | Service terminated |
| Rental visit completed | Agent logs visit | Outcome saved | Send feedback/application link if interested; log next action | Prospect + Agent | Within 2h | Outcome + next step saved | Fallback task for agent | Listing rented / prospect declined |
| Maintenance requested | `POST /api/tenant-requests` | Authenticated tenant | Acknowledge ticket; assign Joka Repairs agent; create diagnostic task | Tenant + Agent | Immediate | Ticket `assigned` + task created | Retry notification; visible in Admin | Ticket `completed`/`closed` |
| Owner approval required | Quote attached | Cost > threshold | Send itemised quote + Approve/Reject link; remind after 24h | Owner(s) | Immediate + 24h | Owner decision recorded | Escalate to coordinator call at 48h | Approved / rejected / cancelled |
| Inspection completed | Agent publishes report | Checklist + photos complete | Notify owner with report link | Owner(s) | Immediate | Owner notification logged | Retry 3×; visible in Owner Portal | N/A |
| Monthly report published | Admin approves statement | Period compiled | Email statement summary + portal link | Owner(s) | Monthly (1st–3rd) | Statement `published` & emailed | Retry 3×; admin retry button | Service closed |
| Agreement nearing expiry | Scheduled cron | `end_date` within 60/30/15d | Send renewal reminder + create coordinator renewal task | Owner, Tenant & Agent | T-60d, T-30d, T-15d | Reminder logged (idempotent) | Flag failed job in Admin | Renewed or terminated |

**Communication Channel Policy:**
- **Primary (Transactional):** Email (Resend or AWS SES India `ap-south-1`) + In-app portal notifications.
- **Secondary (Consent-based):** WhatsApp click-to-chat deep links initially (zero recurring API cost); upgrade to WhatsApp Business Cloud API only when monthly active volume exceeds ~50 managed properties.
- **Strict Separation:** Marketing newsletter (`newsletter_subscribers`) remains strictly separate from transactional notifications, with independent opt-in and one-click unsubscribe.

---

## 6. Stakeholder Operating Model

| Stakeholder | Portal Route | Core Capabilities | Strict Access Boundary |
|---|---|---|---|
| **Property Owner** | `/owner` | My properties, inspection photo reports, maintenance quotes & one-click approvals, monthly statements, signed agreements, payment receipts, assigned manager contact. | Only `properties` where `property_stakeholders.user_id = me AND active = 1`. |
| **Agent / Coordinator** | `/agent` | Assigned leads, consultation notes, own appointment schedule, assigned properties, digital inspection checklists, visit outcomes, follow-up tasks. | Only assigned leads, appointments, and properties (cannot export all leads, manage users, or alter global settings). |
| **Tenant / Resident** | `/tenant-support` | Tenancy details (lease dates, agreement copy), rent payment log, repair requests with photo uploads, technician schedule & updates. | Only own `tenancies`, `payments`, and `tenant_requests` (`user_id = me`). |
| **Administrator** | `/admin` | Full pipeline, agent assignment rules, verified rental listings, appointments, agreement templates, payment verification & receipts, onboarding gate, failed automation/webhook recovery, security audit logs, DPDP data erasure. | Full operational scope; all mutations CSRF-protected and logged to `security_audit_logs`. |
