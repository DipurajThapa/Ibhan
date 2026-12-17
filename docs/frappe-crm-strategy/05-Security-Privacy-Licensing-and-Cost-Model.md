# 05 — Security, Privacy, Licensing & Cost Model

> **Historical document notice (17 December 2026):** This is a pre-implementation design and cost snapshot. The current code already contains a Frappe outbox, webhook and communication adapters; a live Frappe, Meta or Exotel connection is still unverified. Recheck product, license and price claims before a deployment decision. See [current implementation and readiness](../CURRENT_STATUS.md).

---

## 1. Security & Access Control Assessment

### 1.1 Authentication & Least-Privilege RBAC
- **Strict Audience Separation:** External users (`owner`, `tenant`) authenticate **only** against Ibhan PM (`ibhan.in`) using salted `scryptSync` + `HttpOnly`, `SameSite=Lax`, `Secure` session cookies (`src/lib/auth/session.ts`) with property-scoped authorization (`property_stakeholders` + `assertPropertyAccess`). **Zero customers ever receive Frappe CRM accounts.**
- **Frappe CRM Internal Roles (Least Privilege):**
  - `CRM Integration Service` (`ibhan-sync@ibhan.in`): Restricted strictly to `Create`/`Read`/`Write` on `CRM Lead`, `CRM Deal`, `CRM Task`, `Contact` — **no** `Delete`, **no** `System Manager`, **no** access to User/Settings DocTypes.
  - `Ibhan Sales Coordinator`: Read/Write own assigned Leads/Deals; **cannot** bulk-export CSV or delete records.
  - `Ibhan Operations Manager`: Read/Write all Leads/Deals, reassignment, reporting; 2FA (TOTP) mandatory.
  - `System Administrator`: Dedicated break-glass account with 2FA enabled; not used for daily CRM work.

### 1.2 API Security, Webhook Verification & Secrets Management
- **Transport:** Enforce TLS 1.3 / HTTPS (`Strict-Transport-Security` already set in `next.config.ts`) on both `ibhan.in` and `crm.ibhan.in`.
- **Outbound API Auth:** Store `FRAPPE_API_KEY` and `FRAPPE_API_SECRET` exclusively in host environment secrets (never in Git, never prefixed with `NEXT_PUBLIC_`). Rotate keys every 90 days.
- **Inbound Webhook Verification:** Configure Frappe Webhook Secret and verify `X-Frappe-Webhook-Signature` (HMAC-SHA256) with `crypto.timingSafeEqual` in `POST /api/integrations/frappe/webhook`. Reject missing/invalid signatures with `401` and record to `security_audit_logs`.
- **Network Hardening:** Restrict Frappe CRM Desk (`/app`) and API access by Cloudflare Zero Trust / IP allowlist or strong rate limiting where practical; never expose MariaDB (3306) or Redis (6379) to the public internet.

### 1.3 Public vs. Confidential Data Separation
| Data Classification | Examples | Storage & Access Rules |
| --- | --- | --- |
| **Public** | Published & verified rental listing summaries (`society`, `locality`, `configuration`, `monthly_rent`, redacted description), blog posts, service pages. | Served via `PUBLIC_LISTING_COLUMNS` + `redactPublicText()` (strips flat/unit numbers & phone numbers). Indexed by search engines. |
| **Internal Sales (Restricted)** | Lead contact details, budget, UTM source, call logs, WhatsApp/email threads, deal notes. | Stored in Ibhan SQLite + Frappe CRM (`crm.ibhan.in`, `noindex`, authenticated staff only). Never exposed to public APIs or `funnel_events`. |
| **Confidential Operational & Legal** | Exact flat/block/tower numbers (`properties.unit_number`), `rental_listings.confidential_owner_json`, signed agreements (`agreements.rendered_body`, `document_hash`, `signed_ip`), UTR payment refs, tenant KYC/repair photos. | **Retained exclusively in Ibhan PM** (never synced raw into Frappe CRM). Protected by `assertPropertyAccess()`, private `noindex` headers, and expiring signed/bearer tokens. |

---

## 2. Indian Data Protection (DPDP Act 2023 & DPDP Rules 2025)

Based on MeitY's notified **DPDP Rules, 2025** (staggered 18-month commencement runway for core Data Fiduciary obligations):
1. **Itemized, Informed Consent (Rule 3):** Update all Ibhan web forms (`EnquiryForm`, `CallbackModal`, rental application, newsletter) to display clear, plain-language itemized notices stating exact data collected and purpose. Sync `whatsapp_consent` and `newsletter` opt-in timestamps to Frappe CRM.
2. **Instant Consent Withdrawal:** When a customer unsubscribes or revokes WhatsApp/marketing consent on `ibhan.in`, Ibhan PM must immediately enqueue a high-priority outbox update setting `do_not_contact = 1` / `custom_whatsapp_consent = 0` in Frappe CRM.
3. **Storage Limitation & Retention Policy:**
   - Unconverted/cold leads with no active engagement: anonymize/purge personal identifiers after **18–24 months** (configurable scheduled job in both Ibhan PM and Frappe CRM).
   - Signed agreements, financial receipts, and tax/GST records: retain for statutory period (**8 years** under Indian tax/commercial law) in Ibhan PM, separate from marketing data.
4. **Right to Correction & Erasure (Sections 11–12):** Document and implement a staff-executed erasure workflow that cascades across **both** Ibhan SQLite (`crm_contacts`, `crm_leads`, `owner_enquiries`, `callback_requests`, `newsletter_subscribers`, `uploads/`) **and** Frappe CRM (`CRM Lead`, `Contact`, `CRM Note`, `WA Log`), while preserving anonymized financial/legal ledger entries where statutory retention applies.
5. **Data Residency & Processors:** Host both Ibhan PM and Frappe CRM in **India regions** (e.g., AWS Mumbai `ap-south-1`, Frappe Cloud Mumbai/India DC, or DigitalOcean Bangalore `blr1`) to minimize cross-border friction and latency for Kolkata users. Ensure DPAs with Resend, Meta (WhatsApp Cloud API), and Exotel/Twilio.
6. **Legal Disclaimer:** Technical controls support readiness; Indian legal counsel should review privacy notices, West Bengal tenancy agreement terms, stamp duty/registration rules, and DPDP commencement obligations before commercial launch.

---

## 3. Open-Source Licensing Assessment (AGPL-3.0 / GPL-3.0 / MIT)

| Component | License | Commercial & Legal Implication for Ibhan | Safe Compliance Posture |
| --- | --- | --- | --- |
| **Frappe Framework** | **MIT** | Permissive; no copyleft obligation. | Safe for all commercial use. |
| **Frappe CRM** | **AGPL-3.0** | Strong network copyleft: if you **modify** Frappe CRM's source code and provide network access to external users (SaaS / customer portal), you must make modified source code available under AGPL-3.0. | **Zero Risk Posture:** (1) Use Frappe CRM **internally for Ibhan staff only**; (2) **Do NOT fork or modify** `frappe/crm` core code—use only supported Custom Fields, Client/Server Scripts, Webhooks, and REST API; (3) Ibhan's Next.js app communicates strictly over HTTP REST API (separate process/boundary, not a derivative work). |
| **ERPNext** *(Future)* | **GPL-3.0** | Strong copyleft on distributed derivatives. | Same boundary rule: configure via standard UI/custom app fixtures; keep Ibhan Next.js completely decoupled over REST API. |

---

## 4. Backup, Disaster Recovery & Dependency Hygiene

- **Ibhan PM Backups:** Upgrade `scripts/backup-db.mjs` to encrypt daily SQLite `VACUUM INTO` snapshots + `data/uploads/` archives and upload automatically to off-host India object storage (Cloudflare R2 / AWS S3 Mumbai) with 30-day retention. Conduct quarterly restore drills.
- **Frappe CRM Backups:** If on Frappe Cloud, automated daily off-site DB + file backups are included. If self-hosted on VPS, schedule `bench --site crm.ibhan.in backup --with-files` + encrypted upload to S3/R2 daily.
- **RPO / RTO Targets:** RPO ≤ 24 hours (ideally 6 hours during peak leasing season); RTO ≤ 2 hours.
- **Security Updates:** Pin Node 24 LTS, Next.js, and Frappe CRM minor versions; run monthly `npm audit` and Frappe Cloud / `bench update` security patch windows in staging before production.

---

## 5. Estimated Implementation & Recurring Operational Costs

*Estimates assume India-region hosting (USD 1 ≈ INR 85–88) for a lean Joka team (2–8 internal staff, 0–50 managed properties). Figures are planning estimates, not vendor quotes.*

### 5.1 One-Time Implementation Effort (Phases 1–7)

| Phase | Scope | Estimated Effort | Estimated Cost (In-House / Freelance India) |
| --- | --- | --- | --- |
| **Phase 0 (Prerequisite)** | Close Ibhan PM P0/P1 pilot gates (off-host backups, payout controls, admin UI completion, DPDP notices) | 3–5 days | ₹25,000 – ₹50,000 (or in-house) |
| **Phase 1–2** | Frappe CRM provisioning (Frappe Cloud/VPS), custom fields, roles, API auth, HMAC webhook receiver, `crm_sync_outbox` | 4–6 days | ₹35,000 – ₹65,000 |
| **Phase 3–4** | Lead/contact sync, dedup verification, appointment & deal stage sync, historical data migration | 4–6 days | ₹35,000 – ₹65,000 |
| **Phase 5–6** | Onboarding handover links, email/WhatsApp (`frappe_whatsapp`) & Exotel setup, dashboards, disabling duplicate Ibhan alerts | 4–6 days | ₹35,000 – ₹65,000 |
| **Phase 7** | End-to-end synthetic testing, security/RBAC audit, backup/rollback drill, staff training | 3–4 days | ₹25,000 – ₹45,000 |
| **Total (Phases 1–7, excl. Phase 0)** | **Full Staged Frappe CRM Integration** | **15–22 dev days** | **₹1,30,000 – ₹2,40,000 (~$1,500 – $2,800)** |

### 5.2 Recurring Monthly Operational Costs

| Cost Component | Option A: Phase 0 Pilot (Ibhan PM Only — No Frappe) | Option B: Ibhan PM + Frappe Cloud (Recommended Managed) | Option C: Ibhan PM + Self-Hosted VPS (DIY DevOps) |
| --- | --- | --- | --- |
| **Ibhan PM Host (Node 24 + Persistent SSD VPS, 2 vCPU / 4 GB)** | $12 – $24 / mo (₹1,050 – ₹2,100) | $12 – $24 / mo | $12 – $24 / mo |
| **Frappe CRM Hosting (0 per-user license fees)** | $0 | **$25 – $50 / mo** *(Frappe Cloud Private Bench — required for `frappe_whatsapp` & custom fixtures)* | **$15 – $25 / mo** *(2 vCPU / 4 GB India VPS)* + 3–5 hrs/mo DevOps maintenance |
| **Off-Host Encrypted Backups (S3 / R2, <50 GB)** | $1 – $3 / mo | $1 – $3 / mo | $2 – $5 / mo |
| **Transactional Email (Resend)** | $0 (Free tier ≤3k/mo) – $20/mo | $0 – $20 / mo | $0 – $20 / mo |
| **WhatsApp Cloud API (Meta, India conversation charges)** | $0 (manual `wa.me`) | ~$5 – $25 / mo *(usage-based; service replies free within 24h)* | ~$5 – $25 / mo |
| **Telephony (Exotel India — optional, Phase 6)** | $0 | ~$30 – $60 / mo *(₹2,500 – ₹5,000/mo)* | ~$30 – $60 / mo |
| **Total Monthly Recurring (Excl. Optional Exotel)** | **~$13 – $47 / mo (₹1,100 – ₹4,100)** | **~$43 – $122 / mo (₹3,700 – ₹10,500)** | **~$34 – $99 / mo + DevOps time** |

> **Commercial Insight:** Compared to per-seat SaaS CRMs (HubSpot Pro, Zoho CRM Enterprise, Salesforce at $30–$100/user/month), Frappe CRM's **$0 per-user license** saves ₹15,000–₹40,000+/month once Ibhan reaches 4–6 coordinators/agents—**provided** hosting is kept lean on a $25–$50/mo Frappe Cloud Private Bench.
