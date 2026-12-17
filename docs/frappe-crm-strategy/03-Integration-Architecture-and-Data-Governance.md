# 03 — Integration Architecture, Data Governance & Automation/BI

> **Historical document notice (17 December 2026):** This is a pre-implementation design and cost snapshot. The current code already contains a Frappe outbox, webhook and communication adapters; a live Frappe, Meta or Exotel connection is still unverified. Recheck product, license and price claims before a deployment decision. See [current implementation and readiness](../CURRENT_STATUS.md).

**Objective:** Select the simplest, most resilient architecture that keeps Ibhan PM's working operational platform intact while unlocking Frappe CRM's multi-channel communication and sales pipeline capabilities.

---

## 1. Comparison of Integration Approaches

| Option | Description | Pros | Cons / Risks | Verdict |
| --- | --- | --- | --- | --- |
| **Option 1: Retain Ibhan PM + Connect Frappe CRM via REST API & Webhooks** | Ibhan PM stays the storefront, intake outbox, and property/rental operations engine. Frappe CRM runs as a standalone internal sales & communications hub connected via official REST API (`/api/resource`) and HMAC-signed webhooks. | Zero disruption to website/SEO; zero lead loss if CRM is down; zero AGPL customer exposure; preserves atomic SQLite transactions; reversible rollback. | Requires maintaining a clean sync contract and outbox worker; two hosting stacks once enabled. | **RECOMMENDED (Conditional Go)** |
| **Option 2: Replace Selected Ibhan Modules with Frappe Apps** | Replace Ibhan's lead pipeline, tenant support (`/tenant-support` → Helpdesk), or file storage (→ Drive) with Frappe apps. | Fewer custom tables in Next.js. | Splits customer login across 2 systems; breaks atomic `closeRentalDeal` and `owner_approvals` linkage; triggers AGPL-3.0 scrutiny if customer-facing apps are customized. | **Rejected** |
| **Option 3: Adopt Broad Frappe-Based Backend** | Migrate the entire Ibhan backend (properties, tenancies, agreements, portals, rentals) onto Frappe Framework + ERPNext. | Single Python/MariaDB stack eventually. | Discards 183 TypeScript modules, 32 tables, 64 APIs, and E2E-tested workflows; 4–6+ months of zero-revenue rewrite; heavy DevOps/RAM cost pre-launch. | **Rejected** |
| **Option 4: Retain & Improve Ibhan PM Without Frappe** | Keep 100% Next.js + SQLite; build WhatsApp Cloud API, IMAP email sync, telephony, and Kanban UI in-house. | Lowest short-term infrastructure cost ($0 extra hosting); single stack. | **Best for Phase 0 Pilot (0–25 properties)**, but building and maintaining two-way WhatsApp/Email/Exotel telephony and Kanban CRM in-house becomes high technical debt once team scales. | **Adopt for Phase 0 Pilot ONLY** |

---

## 2. Recommended Target Architecture (Option 1)

```mermaid
flowchart TB
    subgraph Public["Public & Customer Surfaces (ibhan.in — Next.js 16.5.1)"]
        WEB["Public Website & SEO<br/>Home, Services, Blog, Rentals"]
        PORTALS["Customer & Field Portals<br/>/owner · /tenant-support · /agent<br/>/agreements/sign · /payments · /appointments"]
    end

    subgraph IbhanCore["Ibhan PM Core Application (Node.js 24 + SQLite WAL)"]
        API["Next.js API Layer<br/>Auth · RBAC · CSRF · Validation"]
        DB[("Ibhan SQLite DB<br/>Properties · Tenancies · Listings<br/>Agreements · Payments · Outbox")]
        OUTBOX["Durable Outbox & Sync Worker<br/>Idempotent Queue · Exponential Backoff"]
        INBOUND["Frappe Webhook Receiver<br/>POST /api/integrations/frappe/webhook<br/>HMAC-SHA256 Verification"]
    end

    subgraph FrappeStack["Frappe CRM Stack (crm.ibhan.in — Internal Staff Only)"]
        FAPI["Frappe REST API & Webhooks<br/>/api/resource/* · Token Auth"]
        FCRM["Frappe CRM (Vue 3 + Python)<br/>CRM Lead · CRM Deal · Tasks · Notes<br/>Kanban · Dashboards"]
        FCOMMS["Omnichannel Connectors<br/>IMAP/SMTP Email · Exotel/Twilio<br/>frappe_whatsapp (Meta Cloud API)"]
        FDB[("MariaDB + Redis")]
    end

    WEB --> API
    PORTALS --> API
    API --> DB
    DB --> OUTBOX
    OUTBOX -->|"HTTPS POST/PUT<br/>Authorization: token key:secret<br/>Idempotency Key: IBH-LD-*"| FAPI
    FAPI --> FCRM
    FCRM <--> FCOMMS
    FCRM --> FDB
    FAPI -->|"HTTPS POST Webhook<br/>X-Frappe-Webhook-Signature"| INBOUND
    INBOUND --> DB
```

### Key Architectural Guarantees
1. **Zero Website Fragility:** Every website enquiry, callback, visit booking, or rental application commits atomically to Ibhan's SQLite database **first** (`inTransaction()`), returns `200 OK` with the `IBH-*` reference ID to the visitor, and enqueues an outbox record. If `crm.ibhan.in` is offline, slow, or under maintenance, **zero customer enquiries are lost**.
2. **No Direct DB Coupling & No Core Forks:** Ibhan PM and Frappe CRM communicate strictly over HTTPS JSON APIs and signed webhooks. Zero direct SQL access between SQLite and MariaDB; zero edits to `frappe/crm` core files.
3. **No Unnecessary Middleware:** No Kafka, RabbitMQ, Zapier, or Make.com required. Ibhan's existing `automation_jobs` / `webhook_deliveries` pattern is extended into a clean, observable outbox table (`crm_sync_outbox`).

---

## 3. Single Source of Truth (SoR) & Synchronization Matrix

| Data Entity | System of Record (SoR) | Secondary Copy | Sync Direction | Trigger / Frequency | Unique Join Key | Conflict Resolution |
| --- | --- | --- | --- | --- | --- | --- |
| **Customer Contact** (`crm_contacts` / Frappe `Contact`) | **Ibhan PM** (for portal identity & consent) / **Frappe CRM** (for enriched sales fields) | Mirrored | Bi-directional (field-scoped) | Event-driven + nightly reconciliation | `custom_ibhan_contact_id` + normalized 10-digit `phone_tail` / lowercase `email` | Ibhan wins on `whatsapp_consent`, `email_opt_out`, and portal `user_id`; Frappe wins on secondary phone/notes. |
| **Lead Intake** (`crm_leads` / Frappe `CRM Lead`) | **Ibhan PM** (capture, score, initial routing) → **Frappe CRM** (qualification stage & owner) | Mirrored | Ibhan → Frappe (create); Frappe → Ibhan (stage/owner/lost_reason updates) | Real-time via Outbox (<10s) + Webhook | `custom_ibhan_ref_id` (`IBH-LD-...`) + `frappe_lead_id` | Last-write-wins per field with timestamp guard (`frappe_updated_at`); stage transitions owned by Frappe until converted. |
| **Owner / Rental Deal** (`CRM Deal` + Ibhan pipeline) | **Frappe CRM** (sales stage, negotiation notes, comms) | Ibhan `crm_leads.stage` / `rental_stage` | Bi-directional (milestone-driven) | Event-driven | `custom_ibhan_ref_id` + `frappe_deal_id` | Ibhan **exclusively** writes hard commercial milestones (`agreement_signed`, `payment_verified`, `tenancy_active`); Frappe cannot forge payment/agreement closure. |
| **Appointments / Visits** (`appointments`) | **Ibhan PM** (slot availability, manage token) | Frappe `CRM Task` / Event | Ibhan → Frappe (create/reschedule/cancel/outcome) | Real-time via Outbox | `custom_ibhan_apt_ref` (`IBH-APT-...`) | Ibhan PM always wins on date/slot/cancellation status. |
| **Rental Listings (Public & Confidential)** (`rental_listings`) | **Ibhan PM** | Read-only reference slug/title in Frappe `CRM Deal` | Ibhan → Frappe (slug/title only) | On enquiry/deal link | `listing_slug` | Confidential owner JSON & unit numbers **never** synced to public fields or unprivileged CRM roles. |
| **Agreements & Payments** (`agreements`, `payments`) | **Ibhan PM** | Status summary fields on Frappe `CRM Deal` | Ibhan → Frappe (status summary only) | On issue / sign / verify | `agreement_ref`, `payment_ref` | Ibhan PM strictly authoritative; raw UTRs/hashes stay in Ibhan PM. |
| **Properties, Tenancies, Inspections, Approvals, Statements** | **Ibhan PM** | Not synced (link-out URL only) | None | N/A | `property_code` | 100% Ibhan PM. |
| **Tenant Repair Requests** (`tenant_requests`) | **Ibhan PM** | Not synced in Phase 1–6 | None | N/A | `IBH-TNT-...` | 100% Ibhan PM (revisit if Helpdesk adopted later). |
| **WhatsApp / Email / Call Logs** | **Frappe CRM** | Summary activity timestamp (optional) | Frappe → Ibhan (optional last-contacted timestamp) | Webhook on call/message | `custom_ibhan_ref_id` | 100% Frappe CRM. |

---

## 4. API Contracts, Authentication & Idempotency

### 4.1 Outbound: Ibhan PM → Frappe CRM
- **Auth:** Dedicated least-privilege Frappe Integration User (`ibhan-sync@ibhan.in`) with API Key/Secret stored in Ibhan environment variables (`FRAPPE_BASE_URL`, `FRAPPE_API_KEY`, `FRAPPE_API_SECRET`). Header: `Authorization: token <api_key>:<api_secret>`.
- **Duplicate Prevention (Idempotent Upsert):**
  1. Before `POST /api/resource/CRM Lead`, Ibhan's sync worker queries `GET /api/resource/CRM Lead?filters=[["custom_ibhan_ref_id","=","IBH-LD-..."]]&fields=["name"]`.
  2. If found, Ibhan stores the returned `name` (`frappe_lead_id`) locally and executes `PUT /api/resource/CRM Lead/{name}` instead of creating a duplicate.
  3. In Frappe CRM, `custom_ibhan_ref_id` is configured as **Unique** on `CRM Lead` (database-level duplicate guard).
- **Custom Fields on `CRM Lead` (via Frappe Fixtures / UI — no core code edits):**
  - `custom_ibhan_ref_id` (Data, Unique, Read-only)
  - `custom_ibhan_contact_id` (Int)
  - `custom_lead_type` (Select matching Ibhan's 10 `LEAD_TYPES`)
  - `custom_persona` (Select matching Ibhan's 8 `LEAD_PERSONAS`)
  - `custom_locality` (Data — Joka corridor)
  - `custom_lead_score` (Int, 0–100)
  - `custom_priority` (Select: `high`, `medium`, `standard`)
  - `custom_whatsapp_consent` (Check)
  - `custom_utm_source`, `custom_utm_campaign` (Data)
  - `custom_ibhan_admin_url` (Data/URL — contextual deep link)

### 4.2 Inbound: Frappe CRM → Ibhan PM
- **Endpoint:** `POST https://ibhan.in/api/integrations/frappe/webhook`
- **Verification:** Validates `X-Frappe-Webhook-Signature` using `crypto.timingSafeEqual` against base64-encoded HMAC-SHA256 of the raw request body using `FRAPPE_WEBHOOK_SECRET`. Rejects unsigned/invalid payloads with `401` and logs `security_audit_logs`.
- **Replay & Loop Prevention:**
  - Every webhook payload includes `event_id` (`doctype + name + modified`) deduplicated in SQLite (`inbound_webhook_events`).
  - Sync updates originating from `ibhan-sync@ibhan.in` in Frappe carry a webhook condition (`doc.modified_by != "ibhan-sync@ibhan.in"`) so Ibhan→Frappe updates **never** echo back into an infinite sync loop.

### 4.3 Error Handling, Retries & Reconciliation
- **Outbox Retries:** Exponential backoff (`10s`, `1m`, `5m`, `30m`, `2h`, max 6 attempts) driven by Ibhan's existing `/api/internal/run-jobs` scheduler.
- **Dead-Letter Queue (DLQ):** Failed sync items move to `status = 'dead_letter'`, trigger an admin alert email via Resend, and appear in `/admin` with a one-click **Retry** button.
- **Nightly Reconciliation Job:** Compares `crm_leads` created/updated in the last 24h without a `frappe_lead_id` (or with stale `sync_hash`) and re-enqueues them automatically.

---

## 5. Automation & Business Intelligence Strategy

### 5.1 Preventing Duplicate Automation Engines
> **Critical Rule:** Never run parallel reminder timers in both Ibhan PM and Frappe CRM for the same event.

| Automation Domain | Authoritative Engine | Mechanism |
| --- | --- | --- |
| Instant enquiry acknowledgement email | **Ibhan PM** (`jobRunner.ts` + Resend) | Fires immediately on form submit so customer gets instant `IBH-*` confirmation even if CRM is down. |
| Lead scoring, corridor routing & auto-matching rental listings | **Ibhan PM** (`workflowEngine.ts`) | Deterministic rules; results synced to Frappe CRM fields. |
| Sales follow-up reminders, overdue task escalation, call/WhatsApp templates | **Frappe CRM** (Native Notifications, Tasks, `frappe_whatsapp`) | Disabled in Ibhan `jobRunner.ts` once Frappe CRM is live (feature flag `CRM_AUTOMATION_DELEGATED=true`) to prevent duplicate reminders. |
| Appointment reminders (24h/day-of), missed visit flagging, expired reservation release | **Ibhan PM** (`jobRunner.ts`) | Tied directly to Ibhan's `appointments` and `property_reservations` tables. |
| Pending agreement (48h) & lease renewal (60d/30d) reminders | **Ibhan PM** (`jobRunner.ts`) | Tied directly to Ibhan's `agreements` and `tenancies` tables. |

### 5.2 Core Dashboards & KPIs
- **Frappe CRM Native Dashboards (Sales & Acquisition):**
  1. Leads by Source & UTM Campaign (Organic SEO, Google Ads, WhatsApp, Referral, NRI vs. Kolkata).
  2. Median Time-to-First-Human-Response vs. 2-Working-Hour SLA (by Coordinator).
  3. Pipeline Funnel & Conversion Rate (`New → Contacted → Qualified → Visit/Assessment → Proposal → Won / Lost` + Lost Reasons).
  4. Overdue Follow-Up Tasks & Unattended Leads (>2h / >24h) per Coordinator.
- **Ibhan PM Admin Dashboard (Operations & Unit Economics):**
  1. Active Managed Properties, Occupancy Rate, and Verified Listings count.
  2. Rental Closures, Average Days-to-Let, and Hold-to-Lease Conversion.
  3. Open Tenant Repair Requests & Pending Owner Quote Approvals (>24h).
  4. Collected Company Fees (strictly separated from owner rent/deposits) and Lease Renewal Pipeline (30d/60d).
  5. Integration Health: Outbox Pending, Dead-Letter Count, Last Successful Sync & Backup Timestamp.
