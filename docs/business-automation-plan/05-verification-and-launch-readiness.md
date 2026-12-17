# 05 — Verification and Launch Readiness

> **Historical document notice (17 December 2026):** This audit, specification or plan reflects the earlier 16 December baseline. Several items listed as missing have since been implemented. It remains useful for rationale, but is not a current feature or launch checklist. See [current implementation and readiness](../CURRENT_STATUS.md).

**Launch Criterion:** The first commercially operational release is ready when Ibhan can reliably execute all three end-to-end business transactions with supporting security, notifications, permissions, and failure recovery:
1. Acquire a property owner → signed agreement → verified payment → active property management.
2. Acquire a tenant → property visit → owner approval → rental agreement & verified payment → tenant onboarding.
3. Manage an active property → digital inspection → owner-approved maintenance → monthly owner statement.

---

## 1. Observed Baseline Verification Results (Already Executed)

All results below are **actual observed outputs** from the current codebase as of 2026-12-16 (synthetic test data only; no live customer communications or payments triggered):

| Check | Command | Observed Result |
|---|---|---|
| Static Lint | `npm run lint` | **Passed** (`0` errors, `0` warnings) |
| Production Build | `npm run build` | **Passed** (`41/41` routes compiled cleanly) |
| SEO, Links & JS Budget | `node scripts/site-check.mjs http://localhost:3001` | **Passed** (`13/13` pages, `16/16` links, `146–155 KB` gzipped JS/page) |
| Dependency Security | `npm audit --omit=dev` | **Passed** (`0` vulnerabilities) |
| Playwright E2E Suite | `npx playwright test` (`tests/e2e/site.spec.ts` + `funnels-security.spec.ts`) | **Passed (9/9)** — covers public routes, single-line desktop H2s, zero broken images, zero duplicate photography, 5 lead forms + CRM pipeline + CSV export, newsletter subscribe/unsubscribe, Blog CMS lifecycle, Resident Portal repair sync, RBAC (`401`/`403`), CSRF `403` on `/api/auth/logout`, unverified rental listing `404`, live `/rentals/[slug]`, appointment double-booking `409`, and zero-PII analytics (`202`/`400`). |

---

## 2. Proposed End-to-End Test Scenarios (Required Before Commercial Launch)

The following tests are **proposed** and must pass as Modules 1–5 are implemented:

### Positive Business Journeys
1. **Owner Acquisition → Active Customer (Module 1–3):** Submit `/property-management` enquiry → verify deduplication on repeat submission → book consultation slot → auto-assign agent → log consultation outcome → issue & digitally sign agreement → submit UPI UTR → verify Admin approval issues receipt & unlocks onboarding → convert lead to Owner + Property without re-entry → complete onboarding checklist → property becomes `active`.
2. **NRI Remote Consultation (Module 2):** Submit `+44` / `+1` phone number → auto-tagged `nri_owner` → book IST slot → receive email confirmation with reschedule link → reschedule slot without duplicate lead → complete remote consultation.
3. **Tenant Acquisition → Onboarded Resident (Module 4):** Admin verifies & publishes listing with photos → prospect books visit on `/rentals/[slug]` → agent logs visit outcome → prospect submits application with magic-byte-verified ID/work proof → owner approves in `/owner` (listing flips to `hold_pending_approval`) → Leave & License signed & deposit verified → tenant account provisioned, `/tenant-support` shows tenancy details, listing flips to `rented`.
4. **Ongoing Operations & Reporting (Module 5):** Agent completes digital inspection + uploads photos → owner views report in `/owner` and receives email → resident logs repair → agent attaches quote → owner approves quote in `/owner` → monthly statement compiled, admin-approved, and emailed to owner.
5. **Admin Failure Recovery (Module 1–2):** Simulate email/webhook failure → verify 3× retry → verify failed job appears in `/admin` with error detail → admin clicks Retry → job succeeds without duplicate delivery.

### Negative & Security Scenarios
1. **Conflicting Appointments:** Concurrent/repeat booking for same agent + date + slot returns `409 Conflict`.
2. **Unavailable Agent:** Booking when all matching agents are busy falls back cleanly to next available slot or admin queue without crashing.
3. **Unsigned Agreement / Unverified Payment:** Attempting to activate onboarding when `agreement.status !== 'signed'` OR `payment.status === 'reference_submitted'` is blocked (`400`/`403`), unless an admin explicitly logs an audited exception.
4. **Cross-Tenant / Cross-Owner Data Isolation (IDOR):** Owner A requesting Owner B's property, inspection photos, agreement, or statement returns `403`; Agent A requesting Agent B's unassigned lead returns `403`; Tenant requesting `/api/admin/**` or `/api/owner/**` returns `403`.
5. **CSRF & Upload Hardening:** Cross-origin `POST`/`PATCH`/`DELETE` to any `/api/admin/**` route returns `403`; uploading an HTML/SVG payload with `mimeType: "image/jpeg"` returns `400` and logs `upload_rejected`.
6. **Missing / Unverified Documents:** Requesting `/rentals/<draft-or-unverified-slug>` returns HTTP `404`; accessing a non-existent agreement token returns `404`.

---

## 3. Indian Regulatory & Compliance Readiness

| Area | Applicable Requirement | Platform Implementation & Action Required |
|---|---|---|
| **Data Protection** | Digital Personal Data Protection (DPDP) Act, 2023 | Explicit opt-in consent already captured on newsletter and WhatsApp; privacy notice published (`/privacy`). **Action (P2-2):** Add Admin data export & erasure/anonymisation tool; ensure backups follow defined retention limits. |
| **Digital Signatures** | Information Technology Act, 2000 (Sec. 3A / 10A) | Native electronic acceptance (signer identity, explicit consent, IP, timestamp, SHA-256 document hash, immutable copy) is legally valid for service agreements (Sec. 10A). For 11-month Leave & License or registered leases in West Bengal, support wet-sign/e-stamp PDF upload in Module 3–4; add Aadhaar eSign (P3-2) when volume justifies. |
| **UPI Payments** | NPCI UPI Guidelines | Static/dynamic `upi://pay` links + manual bank-statement reconciliation carry zero gateway compliance overhead. Never auto-confirm on customer screenshot/UTR. Upgrade to RBI-authorised PA (Razorpay/Cashfree) in P2-6 when volume justifies. |
| **Email & Messaging** | IT Rules & TRAI DLT (if SMS added) | Use authenticated domain email (SPF/DKIM/DMARC via Resend or AWS SES Mumbai `ap-south-1`). Keep transactional emails strictly separate from marketing `Owner Notes`. Avoid SMS until DLT registration is justified. |
| **Call Recording (Future P3-3)** | Privacy & Telegraph/DPDP principles | Manual consultation notes only in Modules 1–5. If AI call transcription is ever enabled in P3-3, require explicit recorded verbal/written consent at call start and opt-out fallback. |

---

## 4. Production Launch Dependencies & Unresolved Business Decisions

### Configuration Required Before Production Go-Live
1. **Hosting & TLS:** Deploy behind HTTPS reverse proxy forwarding `x-forwarded-proto: https` (enforces `Secure` session cookies and HSTS).
2. **Environment Secrets (`.env.local` / Vault):** Set strong `ADMIN_PASSWORD`, `RESIDENT_PASSWORD`, `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET` (for `/api/internal/run-jobs`), and transactional email provider key (`RESEND_API_KEY` or AWS SES credentials + verified `ibhan.in` SPF/DKIM DNS records).
3. **Backup Schedule:** Configure OS cron / host scheduler to run `scripts/backup-db.mjs` daily with off-host encrypted copy.
4. **Legal Templates:** Business owner to approve final wording of the Property Management Agreement and Joka Leave & License template before enabling Module 3–4.

### Unresolved Business Decisions (Recommended Defaults)

| Decision | Recommended Default | Implication | Approval Needed |
|---|---|---|---|
| **Transactional Email Provider** | **Resend** (free up to 3,000 emails/mo) or **AWS SES `ap-south-1`** | Fast setup, Indian/global deliverability, minimal cost. | Domain DNS access & provider sign-off |
| **Initial UPI Reconciliation** | **Manual admin verification** against Ibhan's bank statement | Zero gateway fees (~2% saved) and zero PA onboarding delay for first 50 properties. | Confirm business bank UPI VPA (`@bank`) |
| **Repair Auto-Approval Threshold** | **₹0 (every paid repair requires written owner approval)** — matches current website promise | Preserves core trust promise; owner approves quotes in `/owner`. | Confirm if emergency shut-off cap (e.g. ₹1,500) is desired |
| **Onboarding Gate Override** | **Admin-only override with mandatory audit reason** | Prevents blocking urgent NRI handovers while maintaining full financial/legal audit trail. | Confirm authorised approver(s) |
| **Initial Agent Roster** | **1–3 named coordinators** (`role = 'agent'`) with locality routing rules | Replaces hardcoded strings in `workflowEngine.ts` without complex shift software. | Provide initial coordinator names/emails |

---

## 5. Independent Multi-Perspective Review Summary

- **Business Owner:** Revenue-first sequence (`M1 → M3 → M4 → M5`) reaches paying owner onboarding in ~12–16 dev days without premature paid integrations (no WhatsApp Cloud API, no payment gateway fees, no AI transcription costs).
- **Customer (Owner / NRI / Tenant):** Short initial forms preserved; self-service slot booking/reschedule, transparent quotes & one-click approvals in `/owner`, and honest verified rental availability on `/rentals`.
- **Property Manager / Agent:** Clear `/agent` task & inspection queue, structured consultation notes, and zero duplicate data entry from lead → active property.
- **Software Architect:** Stays modular inside Next.js 16 + SQLite WAL (`node:sqlite`); introduces normalised `properties`/`property_stakeholders` once in Module 1 so every subsequent module builds on one source of truth.
- **QA Reviewer:** Every module has concrete positive + negative acceptance tests, idempotent automation keys, and verified rollback/retry controls before moving to the next module.
