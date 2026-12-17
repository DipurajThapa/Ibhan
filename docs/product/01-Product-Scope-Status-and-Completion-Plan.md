# Ibhan Property Management Platform — Product Scope, Status & Completion Plan

**Version date:** 17 Dec 2026 · **Scope:** Joka, Kolkata (Godrej Se7en, DTC Southern Heights, PS The 102, IIM Joka & Diamond Park) · **Out of scope now:** property sales / resale (kept extensible).

Status legend: ✅ Built & tested · 🟡 Built, needs real-world connection or UI polish · ⏳ Pending · 🚫 Deliberately deferred

---

## 1. Product vision & users

One connected platform for an owner-first property management and rental business.

| User | Needs | Surface |
| --- | --- | --- |
| Individual / multi-property owner | Care, inspections, rent, approvals, statements | Website → `/owner` portal |
| NRI / overseas owner | 24/7 reply, remote approvals, digital agreements | Website, AI chat, WhatsApp, `/owner` |
| Prospective tenant | Verified listings, visit booking, application | `/rentals`, AI chat, WhatsApp |
| Existing tenant | Repairs, status, renewal | `/tenant-support` |
| Field coordinator | Assigned visits, inspections, outcomes | `/agent` |
| Staff / admin | Pipeline, agreements, payments, onboarding, reporting | `/admin` (+ Frappe CRM when enabled) |

## 2. Complete scope vs status

### A. Public website & acquisition
| Capability | Status | Notes |
| --- | --- | --- |
| SEO/AEO/GEO website, blog CMS, newsletter with consent | ✅ | Next.js 16, ~155 KB JS budget |
| Verified rental listings with unit/phone redaction | ✅ | Draft/unverified never public |
| Lead forms (5 entry points), callback, contact | ✅ | Scoring, routing, dedup, IST SLA |
| UTM first/last-touch attribution, public-routes-only analytics | ✅ | Private bearer URLs excluded |
| AI chat concierge (EN/BN/HI, grounded) | 🟡 | Works with rule-based fallback; live Gemini needs `GEMINI_API_KEY` |

### B. CRM & sales workflow
| Capability | Status | Notes |
| --- | --- | --- |
| Lead scoring, corridor routing, 2-working-hour SLA | ✅ | IST Mon–Sat; public holidays not skipped |
| Dedup (5-min window, formatted phones, no orphan rows) | ✅ | Independent audit passed |
| Stage pipeline + auto tasks + lost-lead cleanup | ✅ | `won` blocked without signed agreement + verified payment |
| Frappe CRM sync (outbox, retry, dead-letter, HMAC webhook) | 🟡 | Verified against mock; needs a real Frappe instance + custom fields |
| Kanban board, saved views, shared inbox | ⏳ | Provided by Frappe CRM once connected |
| Marketing campaigns / drip sequences | ⏳ | Needs approved WhatsApp templates + consent segments |

### C. Messaging & voice
| Capability | Status | Notes |
| --- | --- | --- |
| Transactional email (ack, reminders, renewal) | 🟡 | Simulated until `RESEND_API_KEY` set |
| WhatsApp webhook, STOP/START, human-takeover silence | 🟡 | Verified with signed test payloads; needs Meta WABA |
| Exotel voice webhook, call logging, PII redaction | 🟡 | Verified; needs Exotel account |
| AI voice agent (live calls) | ⏳ | Webhook side built; the voice bot itself is not |
| WhatsApp utility templates (6 defined) | ⏳ | Must be submitted/approved in Meta |

### D. Operations
| Capability | Status | Notes |
| --- | --- | --- |
| Appointments: slot lock, reschedule, cancel, reminders | ✅ | Capacity is global per slot, not per agent |
| Agreements: digital signing, document hash, reissue | ✅ | Legal validity needs counsel review |
| UPI payment reference + manual bank verification | ✅ | No automatic bank reconciliation |
| Owner onboarding, checklist, property activation | ✅ | |
| Rental application → hold → approval → closure → handover | ✅ | Single-transaction close |
| Resident repairs, owner quote approval, statements | ✅ | |
| Vendor directory | 🟡 | Directory only; not linked to work orders |
| Private document/KYC vault (masked IDs, 5-min signed URLs) | 🟡 | Local disk; move to encrypted object storage |
| DPDP erasure across all tables | ✅ | Independent audit passed |

### E. Platform & governance
| Capability | Status | Notes |
| --- | --- | --- |
| RBAC, CSRF, security headers, audit log | ✅ | |
| Backups (SQLite snapshot) | 🟡 | Local only; no off-host copy or restore drill |
| Monitoring / health | 🟡 | Health counts posts only |
| Accounting, GST invoices, trust ledger | ⏳ | |
| Renewals, exit inspection, deposit settlement | ⏳ | Reminders exist; full flow does not |
| Reporting dashboards (KPIs, conversion by source) | 🟡 | Basic counts; no trend/funnel charts |

## 3. What is pending, why, and how to complete it

| # | Pending item | Why pending | How to complete | Effort | Depends on |
| --- | --- | --- | --- | --- | --- |
| 1 | Off-host encrypted backups + restore drill | Single-disk SQLite; was out of build scope | Nightly `VACUUM INTO` → encrypt → upload to R2/S3 Mumbai; quarterly restore test | 1–2 d | Storage account |
| 2 | Real Frappe CRM connection | Needs hosting + account; verified on mock only | Provision Frappe Cloud/VPS, create custom fields from doc 03, set `FRAPPE_*` env, run PoC checklist | 3–5 d | Hosting decision |
| 3 | Live email | No provider key in repo | Create Resend account, verify domain, set `RESEND_API_KEY`/`EMAIL_FROM` | 0.5 d | Domain DNS |
| 4 | WhatsApp go-live | Meta business verification + template approval take days | Verify WABA, submit 6 templates, set `WHATSAPP_*`, point webhook | 2–3 d + approval wait | Meta approval |
| 5 | Live Gemini chat | Key not configured | Set `GEMINI_API_KEY`; run red-team prompts before launch | 1 d | API key |
| 6 | Voice agent | Needs telephony, DLT registration, voice model | Start with inbound after-hours only; Exotel + Gemini Live/Sarvam; add disclosure + recording notice | 6–8 d | Exotel KYC, DLT |
| 7 | Encrypted document storage | Local disk vault is interim | Swap `documentVault.ts` storage layer for S3/R2 with SSE | 2 d | Storage account |
| 8 | Admin UI for every action | Several steps (statements, agent provisioning, handover) still API-first | Build one "next action" queue over existing endpoints; remove need for API use | 5–8 d | Operator feedback |
| 9 | Accounting & trust ledger | Needs finance design + CA input | Receipt/invoice numbering now; ERPNext/Zoho Books at ~50 units | 3 d now / later | CA advice |
| 10 | Renewal, exit, deposit settlement | Complex legal/financial flow | Add renewal offer, exit inspection checklist, deposit statement, access revocation | 5–7 d | Policy decisions |
| 11 | Per-agent slot capacity | Global slot is a simplification | Model agent calendars; lock per agent/property | 2–3 d | Roster rules |
| 12 | Monitoring & alerting | Health is minimal | Queue age, backup age, dead-letter count, scheduler heartbeat, alert email | 2 d | |
| 13 | Legal & compliance review | Not a software task | Counsel review of agreements, West Bengal tenancy, DPDP notices, retention periods | external | Counsel |
| 14 | Public-holiday-aware SLA | Calendar not modelled | Add holiday table consumed by `workingHours.ts` | 1 d | |
| 15 | Load / concurrency test | Never run | k6 on enquiry, booking, outbox; confirm single-writer SQLite adequacy | 2 d | Staging |

## 4. Recommended completion order

1. **Safety first (1, 7, 12, 13):** backups, encrypted storage, monitoring, legal review.
2. **Make existing flows usable (8, 3):** operator queue UI, live email.
3. **Reach customers (4, 5):** WhatsApp and live AI chat, after consent text is approved.
4. **Scale sales (2):** connect Frappe CRM once weekly lead volume or team size justifies it.
5. **Close the lifecycle (10, 9, 11, 14).**
6. **Voice (6)** last, inbound only first.

## 5. Release gates (do not launch before)

- Restore of a backup verified on a clean machine.
- One owner and one rental journey completed by a non-technical operator without API calls.
- Zero unexplained funds; payee confirmation process written down.
- Consent notices approved; erasure drill repeated.
- All items in the independent audit register closed or accepted in writing.

## 6. Verification evidence to date

- Typecheck, lint, production build: clean (77 routes).
- Playwright: 17/17. Mock-server integration: 6/6.
- Two independent cold audits: final verdict PASS for CRM workflows and messaging (0 open P0–P3).
- Step-by-step walkthrough with dashboard captures: see `crm-walkthrough-report.md`.
