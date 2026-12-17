# 07 — Addressing Frappe CRM Gaps: End-to-End Property Operations, WhatsApp & AI Voice/Text Agents

> **Historical document notice (17 December 2026):** This is a pre-implementation design and cost snapshot. The current code already contains a Frappe outbox, webhook and communication adapters; a live Frappe, Meta or Exotel connection is still unverified. Recheck product, license and price claims before a deployment decision. See [current implementation and readiness](../CURRENT_STATUS.md).

**Purpose:** Frappe CRM (`frappe/crm`) is a horizontal sales CRM—not an end-to-end Indian property management platform. This specification catalogs every critical capability **missing or deficient in Frappe CRM** required to run Ibhan Property Management end-to-end, and defines the exact architecture to close each gap cleanly—specifically covering **WhatsApp Business Cloud API**, **AI Text Chat Agents**, **AI Voice Agents + Indian Telephony**, and **Core Property Management Operational Gaps**.

---

## 1. Master Gap Matrix: What Frappe CRM Is Missing for End-to-End Ibhan Operations

| # | Missing / Deficient Capability in Frappe CRM | Why It Is Critical for Ibhan PM (Joka / NRI) | Recommended Solution & Authoritative Owner | Priority |
| --- | --- | --- | --- | --- |
| **G1** | **Production-Grade WhatsApp Automation & Consent Enforcement** (`frappe_whatsapp` has 24h window blocks, no bulk throttle, no DPDP opt-out sync, breaks in dev mode) | Primary channel for Joka tenants, local landlords, and overseas NRI owners. | `frappe_whatsapp` (Meta Cloud API, zero BSP markup) + Ibhan consent-gate middleware + pre-approved Meta Utility templates + AI Responder within 24h window. | **P0 (High)** |
| **G2** | **24/7 AI Text Chat Agent (Website + WhatsApp)** | NRI owners in US/UK/UAE/SG message outside IST 9:30–18:30; prospects abandon if not answered immediately with verified Joka listings. | Grounded **Gemini API Tool-Calling Chat Agent** embedded on `ibhan.in` & connected to WhatsApp webhook, strictly reading live verified Ibhan SQLite listings/slots, escalating to Frappe CRM with full transcript. | **P0 (High)** |
| **G3** | **AI Voice Agent & Indian Telephony (English / Bengali / Hindi)** | 70%+ of Kolkata rental & landlord enquiries happen by phone; missed calls during field visits lose leads. | **Exotel (India carrier + AgentStream)** + **Voice AI Orchestrator** (Gemini Live API for English/NRI + Sarvam AI STT/TTS for Bengali/Hindi/code-mixed Joka callers) → logs recording, transcript & summary into Frappe `CRM Call Log` + Ibhan `crm_leads`. | **P1 (Scale)** |
| **G4** | **Multi-Property & Stakeholder Data Model** (Frappe CRM assumes B2B `Organization` → `Contact`) | One NRI/investor owns multiple flats with co-owners (`can_approve_expenses`), assigned agents, and rotating tenants. | Keep `properties`, `property_stakeholders`, and `tenancies` strictly in **Ibhan PM**; map 1 Frappe `Contact` → N `CRM Deal` records linked via `custom_property_code`. | **P0 (Core)** |
| **G5** | **IST Business-Hours Pauseable SLA Engine** (Frappe CRM lacks Helpdesk's pause/resume SLA timers) | Ibhan promises a **2-working-hour reply (Mon–Sat, 9:30–18:30 IST)**. Night/Sunday leads must not falsely breach SLA. | Retain Ibhan's `workingHours.ts` (`addWorkingHoursIso`) to compute `custom_sla_due_at` on intake; Frappe Server Script alerts at T-30m and escalates on breach if `first_responded_on` is empty. | **P1 (Core)** |
| **G6** | **KYC Vault, Lease Execution & Move-In/Out Photo Evidence** (Frappe attachments lack property-scoped RBAC, Aadhaar masking & retention) | Tenant Aadhaar/PAN, Police Verification, Society NOC, stamped agreements, and timestamped inspection photos carry high legal/DPDP risk. | Store strictly in **Ibhan PM + Private Encrypted Object Storage (Cloudflare R2 / AWS S3 Mumbai)** with expiring signed URLs and Aadhaar last-4 masking. Never attach raw KYC to Frappe CRM. | **P0 (Security)** |
| **G7** | **Vendor Dispatch, Repair Quotes & Owner Approval Loop** | Frappe CRM has no contractor work orders or owner expense-approval gates. | Keep `tenant_requests` + `owner_approvals` in **Ibhan PM**; add structured Vendor Directory & WhatsApp utility notifications for technician dispatch and 1-click `/owner` quote approval. | **P1 (Ops)** |
| **G8** | **Rent Trust Accounting, Security Deposits & Indian GST Invoicing** | Frappe CRM has zero accounting. Owner rent/deposits must never co-mingle with Ibhan management fees. | **Near-term (0–50 units):** Hardened Ibhan `payments` + `monthly_statements` with invoice/receipt numbers and offline bank reconciliation. **Scale (50+ units):** Adopt **ERPNext** (or Zoho Books API) for GST & double-entry ledger. | **P1 (Finance)** |
| **G9** | **Public Slot-Locked Appointment Scheduling & Field Agent Mobile Checklist** | Frappe CRM has no public slot-availability picker or structured site-inspection photo form. | Retain Ibhan `/appointments/manage` (upgraded to atomic per-agent/per-property slot locking) and mobile `/agent` workspace; mirror bookings & outcomes to Frappe `CRM Task`. | **P0 (Core)** |
| **G10** | **Frappe API Assignment Race Conditions & Webhook Reliability** | API-inserted leads can trigger Frappe auto-rotate before custom fields commit; outbound webhooks lack dead-letter visibility. | Pass explicit `lead_owner` from Ibhan's `agent_routing_rules`, disable conflicting Frappe auto-rotate on API leads, and enforce `crm_sync_outbox` + DLQ + nightly reconciliation. | **P0 (Infra)** |

---

## 2. End-to-End Omnichannel & AI Agent Architecture

```mermaid
flowchart TB
    subgraph Channels["Customer Entry Channels (24/7)"]
        WCHAT["Website AI Chat Widget<br/>(ibhan.in)"]
        WA["WhatsApp Business Cloud API<br/>(Meta +91 Official Number)"]
        VOICE["Phone Calls (Exotel India)<br/>Inbound · Missed-Call · NRI Callback"]
    end

    subgraph AIOrchestrator["Ibhan AI Agent & Guardrail Layer (Stateless API / Worker)"]
        ROUTER["Intent & Language Router<br/>English · Bengali · Hindi · NRI TZ"]
        TEXTAI["AI Text Agent (Gemini API)<br/>Strict Tool-Calling · Grounded RAG"]
        VOICEAI["AI Voice Agent<br/>Exotel AgentStream ↔ Gemini Live / Sarvam AI"]
        GUARD["Policy & Safety Guardrails<br/>No Unit/Owner Leaks · No Price Fabrication<br/>No Payment Links · Mandatory AI Disclosure"]
    end

    subgraph IbhanPM["Ibhan PM Core (System of Record — Next.js + SQLite)"]
        TOOLS["Read/Write Internal Tools<br/>Search Verified Listings · Check Visit Slots<br/>Create Lead · Book Appointment · Check Consent"]
        OPS["Operations & Vault<br/>Properties · Tenancies · Agreements<br/>UPI Payments · KYC (R2/S3) · Portals"]
    end

    subgraph FrappeCRM["Frappe CRM (crm.ibhan.in — Human Team Hub)"]
        INBOX["Unified Human Inbox<br/>CRM Lead · CRM Deal · CRM Call Log<br/>frappe_whatsapp Thread · AI Summary Note"]
        STAFF["Joka Coordinators & Field Agents<br/>Human Takeover · Negotiations · Closing"]
    end

    WCHAT --> ROUTER
    WA --> ROUTER
    VOICE --> VOICEAI

    ROUTER --> TEXTAI
    TEXTAI <--> GUARD
    VOICEAI <--> GUARD

    GUARD <--> TOOLS
    TOOLS <--> OPS

    GUARD -->|"Escalation / Qualified Lead /<br/>Transcript + Call Recording"| INBOX
    INBOX <--> STAFF
    STAFF -->|"Human Reply (Pauses AI Auto-Reply)"| WA
    STAFF -->|"Click-to-Call"| VOICE
```

---

## 3. Deep-Dive: WhatsApp Business Cloud API (`frappe_whatsapp` + Ibhan Rules)

### 3.1 Solving `frappe_whatsapp` Limitations
1. **Direct Meta Cloud API (Zero BSP Markup):** Connect `frappe_whatsapp` directly to Meta's official WhatsApp Cloud API in **Production Mode** (never dev mode). India (+91) wholesale Meta rates apply directly:
   - **Inbound user messages:** Free.
   - **Free-form service replies (within 24h window):** First **1,000/month free**, then ~₹0.1150/msg (+18% GST).
   - **Utility templates (proactive reminders/confirmations):** ~₹0.1150/msg (+18% GST) for India (+91); international country rates apply for NRI numbers (US/UK/UAE/SG).
   - **Marketing templates (re-engagement):** ~₹0.8631/msg (+18% GST) — use sparingly and only with explicit opt-in.
2. **Mandatory Consent & Opt-Out Gate:** Before any outbound template fires from Frappe, a Frappe Server Script checks `custom_whatsapp_consent == 1` and `do_not_contact == 0`. Typing `"STOP"` or `"UNSUBSCRIBE"` on WhatsApp immediately sets `custom_whatsapp_consent = 0` in Frappe and webhooks back to Ibhan PM.
3. **Human Takeover Lock (`ai_paused_until`):** Whenever a human coordinator sends a message from Frappe CRM's WhatsApp tab, set `custom_ai_paused_until = now + 24 hours` so the AI agent **never** talks over a human coordinator mid-negotiation.
4. **Pre-Approved Meta Utility Templates (Starter Set):**
   - `ibhan_lead_ack_v1`: Instant enquiry acknowledgement with `IBH-LD-*` reference & 2-working-hour SLA.
   - `ibhan_visit_confirm_v1`: Confirmed property visit date, IST slot, society gate landmark, and `/appointments/manage` link.
   - `ibhan_visit_reminder_24h_v1`: 24-hour reminder with quick-reply buttons (`Confirm Visit` / `Reschedule`).
   - `ibhan_owner_quote_approval_v1`: Repair quote summary + link to `/owner` portal for 1-click approval.
   - `ibhan_agreement_ready_v1`: Digital agreement ready for review/signing on `/agreements/sign/[token]`.
   - `ibhan_inspection_published_v1`: Monthly property inspection report published on `/owner`.

---

## 4. Deep-Dive: AI Text Chat Agent (Website + WhatsApp)

### 4.1 Core Capabilities
- **24/7 Instant Qualification:** Engages NRI owners (US/UK/UAE/SG timezones) and Joka rental seekers immediately in **English, Bengali, or Hindi** (including Hinglish/Benglish code-mixing).
- **Live Tool-Calling (Strictly Grounded — Zero Hallucination):** The AI agent has **read-only** access to verified public data and **bounded write** tools:
  1. `search_verified_listings(locality, bhk, max_rent, furnishing)` → Queries `rental_listings` (`status = 'published' AND verified = 1` via `PUBLIC_LISTING_COLUMNS` + `redactPublicText`).
  2. `get_available_visit_slots(date)` → Queries `appointmentsRepository.getSlotsForDate()`.
  3. `capture_qualified_lead(payload)` → Calls `captureAndAutomateLead()` (creates `IBH-LD-*`, dedups, enqueues Frappe CRM sync).
  4. `book_property_visit(payload)` → Calls `appointmentsRepository.bookAppointment()` and returns confirmation + manage link.
  5. `request_human_handoff(reason, summary)` → Flags `CRM Lead` as `High Priority`, pauses AI, posts structured bullet summary into Frappe CRM Note, and alerts assigned Joka coordinator.

### 4.2 Hard Safety & Business Guardrails
The AI Text Agent is **strictly prohibited** from:
- Disclosing exact flat/unit/tower numbers, owner names, owner phone numbers, or `confidential_owner_json` (enforced at the API/tool layer, not just in prompts).
- Quoting custom repair prices, negotiating rent discounts, promising legal/tax outcomes, or issuing UPI payment links/bank account details.
- Answering questions about properties outside verified listings without stating it will check with the Joka coordinator.
- Acting on authenticated tenant/owner private data without verified session auth (for existing tenants/owners, direct them to `/owner` or `/tenant-support`).

---

## 5. Deep-Dive: AI Voice Agent & Indian Telephony

### 5.1 Recommended Architecture for Kolkata & NRI Callers
| Layer | Recommended Choice | Why |
| --- | --- | --- |
| **Cloud Telephony** | **Exotel (India)** | Licensed Indian telecom carrier, native Frappe CRM `CRM Call Log` integration, virtual Joka/Kolkata number, and WebSocket audio streaming (AgentStream) for real-time AI voice. |
| **Voice AI Engine** | **Hybrid:** **Gemini Live API** (English / NRI callers) + **Sarvam AI STT/TTS + Gemini Flash** (Bengali / Hindi / code-mixed local callers) | Gemini Live provides ultra-low-latency multimodal voice turns & native tool calling; Sarvam AI excels at Indian-accented Bengali/Hindi/Hinglish over noisy 4G mobile networks with Indian data residency. |
| **CRM Logging** | **Frappe `CRM Call Log` + `CRM Note`** | Every AI or human call logs caller number, duration, recording URL (private signed link), structured transcript, extracted intent/budget/society, and auto-creates/updates `CRM Lead`. |

### 5.2 Approved High-ROI Voice Use Cases (Phase-Gated)
1. **Inbound After-Hours & Overflow Receptionist (Start Here — Zero TRAI Outbound Risk):** Answers calls outside Mon–Sat 9:30–18:30 IST or when all Joka coordinators are on site visits. Discloses clearly: *"Hello, this is Ibhan Property Management's AI assistant..."*, captures caller intent (owner vs. tenant), society, budget/BHK, checks live visit slots, books callback/visit, and logs summary to Frappe CRM.
2. **Inbound Missed-Call Instant Callback (Opt-In):** If a prospect calls and hangs up during busy hours, triggers an instant WhatsApp message first (cheaper, higher answer rate) or an AI callback within 2 minutes.
3. **Opt-In Visit Confirmation Calls:** Automated 2-hour-prior confirmation call for scheduled property visits (*"Press 1 or say yes to confirm your 4 PM visit at Godrej Se7en, or say reschedule"*).
4. **Explicitly Prohibited:** Cold outbound AI telemarketing or unsolicited promotional calls.

### 5.3 Indian Telecom (TRAI / DND) & DPDP Compliance for AI Voice
- **TRAI A2P & DLT Rules:** Any outbound automated/AI call in India is legally treated as A2P commercial communication. Ibhan must complete **DLT entity & template registration**, declare A2P CLIs with Exotel, strictly scrub numbers against **NCPR/DND**, and use only authorized service/transactional numbering (`1600` series where applicable) for opted-in transactional reminders—never `140` cold spam.
- **Mandatory AI & Recording Disclosure:** Every AI call must announce at the start that the caller is speaking with an AI assistant and that the call is recorded for service quality.
- **PII Redaction & Retention:** Redact PAN/Aadhaar/OTP/bank digits from stored call transcripts; purge raw call recordings after 90–180 days unless tied to an active dispute.

---

## 6. Solving Remaining End-to-End Property Management Gaps

1. **Private Document & KYC Vault (Closing G6):**
   - Move `data/uploads/` and add structured document categories (`tenant_kyc`, `society_noc`, `police_verification`, `signed_agreement`, `inspection_photo`, `vendor_invoice`) onto **Cloudflare R2 or AWS S3 (Mumbai `ap-south-1`)** with server-side encryption (SSE) and 5-minute pre-signed URLs gated by `assertPropertyAccess()`.
   - Enforce **masked Aadhaar** (last 4 digits only) per UIDAI & DPDP norms.
2. **Vendor Dispatch & Repair Closure (Closing G7):**
   - Add a lightweight `vendors` table in Ibhan PM (name, trade, phone, Joka coverage, verified flag) linked to `tenant_requests` and `owner_approvals`.
   - Flow: Tenant logs photo on `/tenant-support` → Coordinator assigns vendor → Vendor quote uploaded → WhatsApp utility alert sent to Owner → 1-click approval on `/owner` → Vendor completion photo attached → Expense flows cleanly into `monthly_statements`.
3. **Financial & Trust-Account Integrity (Closing G8):**
   - Enforce strict separation between **Owner Client Funds** (rent & security deposit — paid directly to owner or tracked as pass-through liability) and **Ibhan Revenue** (management fee, placement fee, onboarding fee).
   - Add sequential GST-ready invoice/receipt numbers (`IBH-INV-FY2627-0001`) in Ibhan PM for 0–50 units; integrate **ERPNext** (or Zoho Books) via API once Ibhan crosses **50+ active properties** or GST registration threshold.

---

## 7. Incremental Cost & Rollout Sequencing for Omnichannel + AI

| Capability | Rollout Stage | Estimated Monthly Running Cost (India) | Build Effort |
| --- | --- | --- | --- |
| **Website AI Text Chat Agent (Gemini API + Ibhan Tools)** | **Stage 1 (Can launch even BEFORE Frappe CRM!)** | **₹1,500 – ₹4,500 / mo** *(Gemini Flash API usage)* | 4–6 days |
| **WhatsApp Business Cloud API (`frappe_whatsapp` + AI Responder)** | **Stage 2 (With Frappe CRM Phase 6)** | **₹1,000 – ₹4,000 / mo** *(Meta direct India rates + 1,000 free service replies)* | 4–5 days |
| **Private Encrypted Document/KYC Vault (Cloudflare R2 / S3 Mumbai)** | **Stage 1 (Phase 0/1 Hardening)** | **₹100 – ₹500 / mo** *(<50 GB)* | 2–3 days |
| **Exotel Telephony + Human Click-to-Call (`CRM Call Log`)** | **Stage 2 (With Frappe CRM Phase 6)** | **₹2,500 – ₹5,000 / mo** | 2–3 days |
| **AI Voice Agent (Exotel AgentStream + Gemini Live / Sarvam AI)** | **Stage 3 (Once inbound call volume > 20/day)** | **₹4,000 – ₹12,000 / mo** *(~₹4–₹8/min blended telephony + voice AI)* | 6–8 days |

> **Key Strategic Takeaway:** You do **not** have to wait for Frappe CRM to gain immediate 24/7 lead conversion lift—the **Website AI Text Chat Agent** and **Encrypted Document Vault** can be built directly on Ibhan PM's existing Next.js + SQLite APIs first, and then seamlessly plug their transcripts and leads into Frappe CRM + `frappe_whatsapp` + Exotel Voice once volume triggers Stage B.
