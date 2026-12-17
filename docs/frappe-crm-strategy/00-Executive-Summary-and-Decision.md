# 00 — Executive Summary & Strategic Decision: Frappe CRM for Ibhan Property Management

> **Historical document notice (17 December 2026):** This is a pre-implementation design and cost snapshot. The current code already contains a Frappe outbox, webhook and communication adapters; a live Frappe, Meta or Exotel connection is still unverified. Recheck product, license and price claims before a deployment decision. See [current implementation and readiness](../CURRENT_STATUS.md).

**Date:** 16 December 2026  
**Project Audited:** `C:\Siyawat\Ibhan Interiors\Ibhan PM\Ibhan`  
**Final Recommendation:** **CONDITIONAL GO** *(Staged Sidecar Integration of Frappe CRM via REST API & Webhooks — ONLY after Phase 0 Pilot Readiness & Volume Triggers are met)*

---

## 1. The Verdict: Conditional Go (Not an Immediate Deployment)

Based on a direct audit of the existing codebase (`Ibhan PM\Ibhan`) and an evidence-based evaluation of the Frappe ecosystem, **Ibhan Property Management should NOT deploy Frappe CRM immediately, and should NOT replace its existing Next.js operational platform with Frappe.**

Instead, Ibhan should follow a **two-stage, trigger-based Conditional Go strategy**:

1. **Stage A — Now (Phase 0 Pilot: 0–25 properties, 1–2 coordinators):** **Retain Ibhan PM standalone (Option 4).** The codebase already contains a working 32-table SQLite database, 64 APIs, 19 pages, deterministic lead scoring/routing, duplicate suppression, appointment booking, digital agreement signing, UPI payment verification, and 4 role-scoped portals (`/admin`, `/agent`, `/owner`, `/tenant-support`). Deploying a second Python/MariaDB/Redis stack before closing pre-launch P0/P1 readiness gaps and proving paid pilot traction in Joka would add unnecessary operational overhead.
2. **Stage B — Triggered Adoption (Phases 1–7):** **Integrate Frappe CRM + `frappe_whatsapp` as an internal Sales & Communication Hub via REST API and HMAC Webhooks (Option 1)** once **any** of the following business triggers is reached:
   - Active inbound enquiry volume exceeds **15–25 leads/week**, OR
   - Sales/leasing team grows to **≥ 2–3 active coordinators**, OR
   - Business requires a **shared two-way WhatsApp Business Cloud API inbox, IMAP/SMTP email threading, and Exotel/Twilio call logging** to eliminate coordinator phone silos (especially for NRI owners and tenant leasing).

---

## 2. Ecosystem Classification Summary

| Product | License | Decision | Reason |
| --- | --- | --- | --- |
| **Frappe Framework** | MIT | **Adopt Now** *(runtime only)* | Required backend for Frappe CRM; do not migrate Next.js app onto it. |
| **Frappe CRM** | AGPL-3.0 | **Adopt Now (Conditional)** | Solves two-way Email/WhatsApp/Telephony, Kanban sales pipeline, and no-code CRM views at $0/user license. Internal staff only. |
| **`frappe_whatsapp`** | MIT | **Adopt with CRM (Phase 6)** | Brings consent-gated Meta WhatsApp Cloud API conversations into Lead/Deal timelines. |
| **Frappe Helpdesk** | AGPL-3.0 | **Consider Later** | Ibhan's `/tenant-support` is tightly coupled to `properties`, `tenancies`, and `owner_approvals`. Revisit at 100+ managed units. |
| **Frappe Insights** | AGPL-3.0 | **Consider Later** | Premature before 6+ months of live transaction data. Native CRM + Admin KPIs suffice initially. |
| **ERPNext** | GPL-3.0 | **Consider Later** | Valuable at 50+ managed properties for GST invoicing, vendor bills, and double-entry owner trust accounting; too heavy today. |
| **Frappe Drive** | AGPL-3.0 | **Not Required** | Use private encrypted object storage (Cloudflare R2 / AWS S3 Mumbai) instead. |
| **Frappe Builder** | AGPL-3.0 | **Not Required** | Replacing Ibhan's fast, SEO-engineered Next.js 16.5.1 website would be a severe regression. |

---

## 3. High-Level Architecture & Commercial Snapshot

- **System Boundary:** **Ibhan PM (`ibhan.in`)** remains the authoritative System of Record for the Public Website, Verified Listings, Lead Intake & Durable Outbox, Appointments, Digital Agreements, UPI Payments, Properties, Tenancies, Inspections, Owner Approvals, Statements, and Customer Portals. **Frappe CRM (`crm.ibhan.in`)** operates strictly as an internal staff sales & communications hub.
- **Zero Lead Loss:** Website forms commit atomically to Ibhan SQLite first and sync asynchronously via `crm_sync_outbox`. Frappe CRM downtime never blocks a customer enquiry.
- **Zero AGPL Risk:** Zero external customers access Frappe CRM, and zero core `frappe/crm` code is modified.
- **Estimated Cost (When Triggered):** One-time implementation **₹1.3L – ₹2.4L** (15–22 dev days across Phases 1–7); incremental recurring hosting **$25–$50/month** on Frappe Cloud Private Bench (plus usage-based WhatsApp Cloud API and optional Exotel telephony), with **$0 per-seat CRM licensing**.

---

## 4. Strategy Documentation Index

All 11 required deliverables are structured across the following specifications in `docs/frappe-crm-strategy/`:

1. [00-Executive-Summary-and-Decision.md](./00-Executive-Summary-and-Decision.md) — Executive summary, Conditional Go verdict, triggers, and document index.
2. [01-Existing-Application-and-Architecture-Audit.md](./01-Existing-Application-and-Architecture-Audit.md) — Full technical & operational audit of `Ibhan PM\Ibhan` (stack, 32 tables, 64 APIs, CRM engine, portals, gaps, duplications).
3. [02-Frappe-Ecosystem-Evaluation-and-Gap-Analysis.md](./02-Frappe-Ecosystem-Evaluation-and-Gap-Analysis.md) — Frappe ecosystem suitability matrix, functional gap/duplication analysis, known limitations, and UX consistency plan.
4. [03-Integration-Architecture-and-Data-Governance.md](./03-Integration-Architecture-and-Data-Governance.md) — Comparison of 4 options, Mermaid target architecture, SoR & sync matrix, API/webhook contracts, outbox recovery, and automation/BI KPIs.
5. [04-End-to-End-Business-Workflows.md](./04-End-to-End-Business-Workflows.md) — End-to-end Mermaid diagrams and operational specs for Owner Acquisition, Rental Acquisition, Existing Customer Management, and Marketing/Nurturing across all 7 personas.
6. [05-Security-Privacy-Licensing-and-Cost-Model.md](./05-Security-Privacy-Licensing-and-Cost-Model.md) — RBAC, HMAC security, public vs. confidential data separation, Indian DPDP Act 2023 / Rules 2025 compliance, AGPL/GPL analysis, DR, and INR/USD cost model.
7. [06-Phased-Roadmap-Testing-and-Rollback-Plan.md](./06-Phased-Roadmap-Testing-and-Rollback-Plan.md) — Phased roadmap (Phase 0 + Phases 1–7), 10 observable acceptance tests, verification boundaries, rollback strategy, and critical self-review.
8. [07-Frappe-CRM-Gaps-Omnichannel-and-AI-Agent-Architecture.md](./07-Frappe-CRM-Gaps-Omnichannel-and-AI-Agent-Architecture.md) — Deep-dive addressing all missing Frappe CRM capabilities for end-to-end property management: WhatsApp Cloud API, AI Text Chat Agent, AI Voice Agent (Exotel + Gemini Live / Sarvam AI), TRAI/DND compliance, KYC Vault, Vendor Dispatch, and Trust Accounting.
