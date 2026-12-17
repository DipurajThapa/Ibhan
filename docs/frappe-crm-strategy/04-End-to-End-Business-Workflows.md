# 04 — End-to-End Business Workflows

> **Historical document notice (17 December 2026):** This is a pre-implementation design and cost snapshot. The current code already contains a Frappe outbox, webhook and communication adapters; a live Frappe, Meta or Exotel connection is still unverified. Recheck product, license and price claims before a deployment decision. See [current implementation and readiness](../CURRENT_STATUS.md).

**Scope:** Property management acquisition, rental acquisition, existing customer management, and marketing/lead nurturing across all 7 Ibhan personas.  
**Out of Scope (Extensible):** Property sales and resale brokerage are excluded from current implementation, though Frappe `CRM Deal` pipelines can support a separate `Property Sales` pipeline in the future via configuration without schema rewrites.

---

## 1. Persona Coverage Matrix

| Persona | Primary Entry Points | Core Needs Supported | Systems Touched |
| --- | --- | --- | --- |
| **Individual Property Owner** | `/property-management`, `/contact`, callback modal | Transparent upkeep, vacant flat inspections, rental readiness | Ibhan PM (Intake, Portal) + Frappe CRM (Sales) |
| **Multi-Property Owner** | `/property-management`, direct coordinator referral | Consolidated multi-home oversight, single contact linked to multiple properties/deals | Ibhan PM (`crm_contacts` → N `properties`) + Frappe CRM (`Contact` → N `CRM Deal`) |
| **NRI / Overseas Property Owner** | `/property-management` (NRI consultation), WhatsApp, email | Asynchronous updates, timezone-safe scheduling, digital agreements, remote quote approvals | Ibhan PM (Portal, Agreements, Approvals) + Frappe CRM (WhatsApp/Email timeline) |
| **Property Investor** | `/rental-management`, `/property-management` | Yield optimization, occupancy speed, monthly statements | Ibhan PM (Rentals, Statements) + Frappe CRM (Deal tracking) |
| **Prospective Tenant** | `/rentals`, `/rentals/[slug]`, visit booking | Verified listings, quick shortlisting, guided visits, clean rental closure | Ibhan PM (Listings, Visits, Applications, Signing) + Frappe CRM (Leasing pipeline) |
| **Existing Tenant** | `/tenant-support` | Repair requests with photos, status visibility, lease renewal | Ibhan PM exclusively |
| **Property Managers & Staff** | `crm.ibhan.in` (Sales) + `ibhan.in/admin` & `/agent` (Ops) | Zero duplicate entry, clear next actions, SLA visibility, mobile field workspace | Frappe CRM + Ibhan PM |

---

## 2. Workflow 1 — Property Management Acquisition

```mermaid
flowchart LR
    A["Website Enquiry<br/>(ibhan.in)"] --> B["Ibhan SQLite Save<br/>+ Instant Ack Email<br/>+ Outbox Push"]
    B --> C["Frappe CRM Lead<br/>Auto-Scored & Routed"]
    C --> D["Qualification<br/>(Call / WhatsApp / Email)"]
    D --> E["Owner Consultation<br/>(Ibhan Appointment)"]
    E --> F["Property Assessment<br/>(Agent /agent Visit)"]
    F --> G["Proposal & Follow-up<br/>(Frappe CRM Deal)"]
    G --> H["Digital Agreement<br/>& UPI Onboarding Fee<br/>(Ibhan PM)"]
    H --> I["Conversion & Owner<br/>Onboarding<br/>(Ibhan /admin)"]
    I --> J["Active Property Ops<br/>(/owner Portal)"]
```

| Attribute | Specification |
| --- | --- |
| **Trigger & Entry Point** | Owner submits form on `/property-management`, `/contact`, `/blog`, or callback modal (`POST /api/leads`, `/api/enquiries`, `/api/callbacks`). |
| **Required Information** | Full name, phone (normalized 10-digit tail), locality/society, property type, configuration, owner location (`kolkata` / `other-india` / `nri`), service scope, explicit WhatsApp consent flag, email (required before agreement issuance). |
| **Responsible User / System** | **System (Ibhan PM):** atomic save, dedup, scoring, routing, ack email, outbox sync. **Coordinator (Frappe CRM):** qualification, consultation, proposal follow-up. **Field Agent (`/agent`):** physical site assessment. **Admin (`/admin`):** agreement, UTR verification, conversion. |
| **Status Transitions** | `New Lead` → `Contacted` → `Qualified` → `Inspection Scheduled` → `Proposal Sent` → `Won / Onboarded` (or `Closed / Lost` with mandatory `lost_reason`). |
| **Automated vs. Manual Actions** | **Automated:** 5-min dedup, score (`20–100`), corridor routing, instant Resend ack email, Frappe `CRM Lead` upsert, 2-working-hr SLA task, 48h unsigned agreement reminder. **Manual:** qualification call/WhatsApp, physical flat walkthrough, package quote, UTR verification against bank statement. |
| **Follow-Ups, Reminders & Escalations** | 2-working-hour first-response SLA (Mon–Sat IST); unattended alert at 2h; coordinator manager escalation at 24h; proposal follow-up at +48h and +5d; cap of 2 unanswered automated messages (`maxUnansweredFollowUps`). |
| **Exception Handling** | If Frappe CRM is unreachable, Ibhan queues in `crm_sync_outbox` and retries with backoff; coordinator can still view lead in `/admin`. If owner declines or goes silent, mark `Lost` with reason (never delete history); cancel pending automated reminders. |
| **Completion Criteria** | Signed property management agreement (`agreements.status = 'signed'`), verified onboarding fee (`payments.status = 'verified'`), `properties` row + `property_stakeholders` (`primary_owner` / `co_owner`) created, and onboarding checklist tasks generated. |
| **Handover to Next Workflow** | Owner receives `/owner` credentials/activation; property enters **Existing Customer Management** (scheduled inspections, approvals, statements, and optionally **Rental Acquisition** if owner opts to let). |

---

## 3. Workflow 2 — Rental Acquisition

```mermaid
flowchart LR
    A["Verified Rental Listing<br/>(ibhan.in/rentals)"] --> B["Tenant Enquiry /<br/>Visit Booking"]
    B --> C["Frappe CRM Lead<br/>+ Auto-Matched Listings"]
    C --> D["Requirement Qualification<br/>(Budget, Move-in, Family)"]
    D --> E["Visit Scheduling &<br/>Confirmation (Ibhan)"]
    E --> F["Guided Visit & Outcome<br/>(Agent /agent)"]
    F --> G["Application, Offer &<br/>Time-Limited Hold (Ibhan)"]
    G --> H["KYC Verification &<br/>Owner Approval"]
    H --> I["Lease Signing &<br/>Verified Settlement"]
    I --> J["Atomic Rental Closure<br/>& Move-In Handover"]
```

| Attribute | Specification |
| --- | --- |
| **Trigger & Entry Point** | Prospective tenant enquires on `/rentals/[slug]`, books a visit (`POST /api/appointments`), or submits general rental enquiry (`POST /api/leads` with `leadType = rental_enquiry`). |
| **Required Information** | Full name, phone, email, budget (INR), configuration, preferred society/locality, move-in window, occupant count, occupation, furnishing preference. |
| **Responsible User / System** | **System (Ibhan PM):** listing verification check (`published` + `verified = 1`), slot check, auto-match up to 3 listings, outbox sync. **Rentals Coordinator (Frappe CRM):** qualification, WhatsApp/call follow-up, negotiation. **Field Agent (`/agent`):** guided visit & visit feedback. **Admin (`/admin`):** offer, reservation hold, KYC check, agreement, payment verification, atomic `closeRentalDeal`. |
| **Status Transitions** | `new_enquiry` → `qualified` → `visit_scheduled` → `visit_completed` → `application_submitted` → `hold_pending_approval` → `agreement_issued` → `rented` (or `lost` / `withdrawn`). |
| **Automated vs. Manual Actions** | **Automated:** auto-match verified listings, appointment confirmation email + self-service `/appointments/manage` token, 24h/day-of visit reminders, missed-visit flagging + reschedule task, automatic expiry of unused `property_reservations` holds. **Manual:** physical property tour, tenant KYC verification, owner approval confirmation, offer negotiation, key handover & meter reading. |
| **Follow-Ups, Reminders & Escalations** | 2-working-hour first response; post-visit follow-up within 24h if no application submitted; hold-expiry warning before auto-release; 48h pending lease agreement reminder. |
| **Exception Handling** | Competing applicants blocked by atomic listing/hold guard (`listingAvailability.ts`). Prospect withdrawal must **never** be misclassified as owner rejection; open holds, pending agreements, and reminders are explicitly cancelled on withdrawal/loss. Owner contact details and flat numbers remain redacted until verified visit/lease stage. |
| **Completion Criteria** | Matched `lead_id` + `signed` rental agreement + verified linked settlement → single-transaction `closeRentalDeal` creating `tenancies` row, setting listing to `rented`, and initializing `handover_checklists`. |
| **Handover to Next Workflow** | Tenant account activated and linked via `property_stakeholders` (`active_tenant`); tenancy enters **Existing Customer Management** (`/tenant-support` + 60d/30d renewal reminders). |

---

## 4. Workflow 3 — Existing Customer Management (Service, Maintenance & Retention)

```mermaid
flowchart LR
    A["Tenant Repair Request<br/>(/tenant-support) or<br/>Owner Request (/owner)"] --> B["Ibhan PM Ticket<br/>Bound to Property & Tenancy"]
    B --> C["Coordinator Triage &<br/>Vendor Inspection"]
    C --> D{"Expense > Threshold<br/>or Owner Approval?"}
    D -- Yes --> E["Owner Quote Approval<br/>(/owner Portal)"]
    D -- No --> F["Technician Dispatch &<br/>Service Delivery"]
    E -- Approved --> F
    E -- Declined --> G["Close / Re-quote"]
    F --> H["Completion Evidence &<br/>Monthly Statement Entry"]
    H --> I["Resolution, Feedback &<br/>60d/30d Lease Renewal"]
```

| Attribute | Specification |
| --- | --- |
| **Trigger & Entry Point** | Authenticated tenant submits repair request on `/tenant-support` (`POST /api/tenant-requests` with optional photo), owner requests inspection/service, or `jobRunner.ts` triggers 60d/30d lease renewal notice. |
| **Required Information** | Authenticated `user_id`, bound `property_id` & `tenancy_id`, issue category, urgency (`routine` / `urgent`), preferred window, description, optional validated photo (≤ 5 MB). |
| **Responsible User / System** | **System (Ibhan PM):** property-access RBAC enforcement, ticket reference (`IBH-TNT-...`), owner approval reminders, 60d/30d renewal notices. **Operations Coordinator (`/admin`):** vendor dispatch, quote entry, resolution logging. **Owner (`/owner`):** one-click approve/decline quote (`can_approve_expenses = 1`). |
| **Status Transitions** | Ticket: `received` → `assigned` → `awaiting_owner_approval` → `in_progress` → `resolved` → `closed`. Approval: `pending` → `approved` / `declined` → `paid`. |
| **Automated vs. Manual Actions** | **Automated:** ticket confirmation, 24h pending-approval reminder to owner, scheduled tenancy activation on IST start date, 60d/30d renewal notices. **Manual:** vendor coordination, photo evidence review, expense verification, move-out inspection & deposit settlement. |
| **Follow-Ups, Reminders & Escalations** | Urgent repairs escalated within 2 working hours; pending owner approvals reminded at 24h; unresolved tickets >72h flagged in Admin exception queue. |
| **Exception Handling** | Co-owners without `can_approve_expenses` cannot approve spend; declined quotes close or trigger re-quote without mutating prior decision; tenancies are **never** auto-ended solely by date—explicit exit inspection, key return, and access revocation (`property_stakeholders.active = 0`) are required. |
| **Completion Criteria** | Verified repair completion notes/evidence, reconciled expense in `monthly_statements`, or completed renewal/exit checklist with stakeholder access updated. |
| **Handover to Next Workflow** | On confirmed tenant move-out, unit transitions back to **Rental Acquisition** (re-inspection → verified listing republish) or **Vacant Property Care**. |

---

## 5. Workflow 4 — Marketing & Lead Nurturing

```mermaid
flowchart LR
    A["Visitor Arrival<br/>(SEO / Ads / Referral)"] --> B["Public Attribution Capture<br/>(UTM First & Last Touch)"]
    B --> C["Consent-Gated Capture<br/>(Newsletter / Checklist / Lead)"]
    C --> D["Segmentation in<br/>Ibhan & Frappe CRM<br/>(NRI · Investor · Tenant)"]
    D --> E["Drip / Re-engagement<br/>(Opt-In Email / Approved<br/>WhatsApp Templates)"]
    E --> F["Re-engaged Prospect →<br/>Active Deal Conversion"]
```

| Attribute | Specification |
| --- | --- |
| **Trigger & Entry Point** | Visitor arrives with UTM parameters (tracked only on public pages via `AttributionTracker.tsx`), subscribes to newsletter (`newsletter_subscribers`), downloads Joka checklist (`blog_checklist_lead`), or becomes a stalled/cold lead. |
| **Required Information** | Email and/or phone, explicit itemized consent (`consent_given`, `consent_text`, `whatsapp_consent`), `first_utm_source`, `first_utm_campaign`, `last_utm_source`, persona segment, locality interest. |
| **Responsible User / System** | **System (Ibhan PM):** public-only attribution (zero private bearer URLs), consent storage, one-click `/newsletter/unsubscribe`. **Marketing / Sales (Frappe CRM):** segmentation, approved WhatsApp template re-engagement, campaign ROI attribution. |
| **Status Transitions** | Subscriber: `active` → `unsubscribed` (instant suppression). Cold Lead: `nurture` → `re_engaged` → `qualified` (or `unsubscribed` / `erased`). |
| **Automated vs. Manual Actions** | **Automated:** first/last UTM persistence on `crm_contacts`, instant unsubscribe sync from Ibhan PM → Frappe CRM (`do_not_contact = 1`), capped follow-up cadence (max 2 unanswered automated nudges). **Manual:** curated Joka market guides, seasonal NRI property care reminders. |
| **Follow-Ups, Reminders & Escalations** | Quarterly check-in for cold NRI/owner leads (only with active consent); zero outreach after opt-out. |
| **Exception Handling** | Any opt-out or DPDP erasure request immediately suppresses email/WhatsApp across both Ibhan PM and Frappe CRM; Meta 24h window blocks free-form WhatsApp outside approved templates. |
| **Completion Criteria** | Re-engaged lead creates/reopens a qualified `CRM Deal` linked to original `first_utm_source` for closed-loop conversion attribution. |
| **Handover to Next Workflow** | Re-engaged owner enters **Property Management Acquisition**; re-engaged tenant enters **Rental Acquisition**. |
