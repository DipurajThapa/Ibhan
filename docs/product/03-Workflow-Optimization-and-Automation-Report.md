# 03 — Workflow Optimization & Autonomous Automation Report

> **Historical document notice (17 December 2026):** This report records the code and synthetic checks at the stated date and baseline. Some findings have since changed. It does not establish live-provider delivery, customer adoption or current launch readiness. See [current implementation and readiness](../CURRENT_STATUS.md).

**Date:** 17 December 2026  
**Scope:** End-to-end audit and optimization of Ibhan Property Management (`C:\Siyawat\Ibhan Interiors\Ibhan PM\Ibhan`).  
**Principle Applied:** Eliminate → Simplify → Automate deterministically (`L1–L3`) → AI-assist (`L4`) → Human exception/authorization (`L5`).

---

## 1. Multi-Level Decision Framework Implemented

| Level | Mechanism | Where Applied in Ibhan PM |
| --- | --- | --- |
| **L1** | **Deterministic Rules** | Centralized in `src/lib/rules/businessRules.ts` (`version: 2026.12.1`): corridor scoring, 5-min phone-tail dedup, IST Mon–Sat 09:30–18:30 SLA, auto-advance on `owner_consultation` booking, task `next_action` recomputation on completion, and **autonomous Owner Conversion on `onboarding_fee` payment verification**. |
| **L2** | **Conditional Logic** | `workflowEngine.ts` (persona routing, listing auto-match), `jobRunner.ts` (max 2 unanswered follow-ups, `CRM_AUTOMATION_DELEGATED` switch, DPDP suppression), `rentalWorkflowRepository.ts` (deal closure gates). |
| **L3** | **Contextual Validation** | `listingAvailability.ts` (atomic hold/application guards), `paymentsRepository.ts` + `onboardingRepository.ts` (signed agreement + verified payment cross-check), `privacy/erase/route.ts` (transitive 15-table identity closure), `frappe/webhook/route.ts` (blocking forged `Won` status). |
| **L4** | **AI-Assisted** | `chatAgent.ts` + `ibhanTools.ts`: 24/7 EN/BN/HI concierge strictly grounded in live verified listings and slots, with pre-scan PII redaction (`Aadhaar`, `PAN`, `OTP`, `Flat/Tower`) and 24h human-handoff lock. |
| **L5** | **Human Intervention** | Retained **only** for mandatory discretion/legal/financial checks, surfaced with full context and resume actions via `exceptionQueue.ts` (`/api/admin/exceptions`). |

---

## 2. Issues Identified & Resolved

| # | Bottleneck / Redundancy Found | Root Cause Fix Implemented |
| --- | --- | --- |
| **1** | **Scattered hardcoded rules** across 4+ modules | Created versioned `src/lib/rules/businessRules.ts` (`2026.12.1`) with env overrides (`RULE_*`, `FOLLOWUP_*`). |
| **2** | **Manual `/convert` handoff after payment verification** | `paymentsRepository.verifyPayment()` now automatically triggers `onboardingRepository.convertLeadToOwner()` when a `property_management` agreement is signed and `onboarding_fee` is verified (with audit logging on collision). |
| **3** | **Manual temporary password copying** (and discarded tenant passwords) | Added `account_activation_tokens` + `src/lib/auth/activation.ts` + `/activate/[token]` + `/api/auth/activate`. Both `convertLeadToOwner` and `onboardApprovedTenant` queue 7-day self-service activation emails automatically. |
| **4** | **Owner consultation bookings left leads at `qualified`** | `appointmentsRepository.bookAppointment()` now advances `owner_consultation` to `inspection_scheduled`, clamps same-day reminder `due_at` to `>= now`, and enqueues Frappe sync. |
| **5** | **Stale `next_action` after completing tasks** | `crmWorkflowRepo.updateTaskStatus()` now automatically recomputes `crm_leads.next_action` and `next_follow_up_at` to the next pending task. |
| **6** | **Exceptions scattered across 3 tables with no resume flow** | Built `src/lib/automation/exceptionQueue.ts` + `/api/admin/exceptions` + `OmnichannelIntegrationsPanel.tsx` providing context, recommended resolution, and one-click **Retry & Resume** from checkpoint. |

---

## 3. Before-and-After Operational Comparison

| Metric / Dimension | Before Optimization | After Optimization |
| --- | --- | --- |
| **Owner Acquisition Manual Handoffs** | **5** (Qualify → Book Consult → Move Stage → Verify UTR → Click Convert → Share Password) | **2** (Qualify/Consult → Verify UTR on Bank Statement; stage, conversion, checklist & activation email are automatic) |
| **Tenant Onboarding Credential Handoff** | **Manual / Broken** (`initialPassword` discarded on `closeRentalDeal`) | **0 manual steps** (7-day self-service `/activate/[token]` email queued automatically) |
| **Task Queue Hygiene** | Manual `next_action` edit after task completion | **Automatic** recomputation on every `PATCH /api/admin/crm/tasks/[id]` |
| **Exception & Failure Recovery** | Check 3 separate DB tables / logs manually | **1 unified Exception Queue** (`/api/admin/exceptions`) with **Retry & Resume** |
| **Business Rules Maintainability** | Hardcoded constants across 4 files | **1 versioned registry** (`BUSINESS_RULES v2026.12.1`) |

---

## 4. Remaining Human Intervention Points (Justified)

Every remaining L5 human action has a strict factual, financial, legal, or physical justification:
1. **Bank Statement UTR Verification (`paymentsRepository.verifyPayment`):** Financial/fraud control — no automated bank-feed API exists; staff must confirm funds landed in the confirmed bank account before issuing a receipt or triggering onboarding.
2. **Owner Repair Quote Approval (`/owner` portal):** Contractual/financial authorization — owners must explicitly approve vendor spend above routine care (`can_approve_expenses = 1`).
3. **Tenant KYC & Physical Key/Meter Handover:** Legal/physical verification — confirming original Aadhaar/PAN, police verification, society NOC, and physical flat keys cannot be automated in software.
4. **Escalated AI / WhatsApp Conversations (`ai_paused_until`):** Subjective judgement/negotiation — AI yields for 24h when a customer requests a coordinator or enters price negotiation.
5. **Unrecoverable Exceptions (`dead_letter` / `failed`):** External outage or invalid customer contact data requiring human correction before clicking **Retry & Resume**.

---

## 5. Verification Evidence

- **TypeScript (`tsc --noEmit --incremental false`) & ESLint (`npm run lint`):** 0 errors, 0 warnings.
- **Production Build (`npm run build`):** 80 routes compiled cleanly.
- **Free Mock-Server Integration Suite (`node scripts/test-free-integrations.mjs`):** 6/6 passed.
- **Playwright E2E Suite (`npx playwright test`):** 17/17 passed.
- **Independent Workflow Optimization Reviewer (`ba514edb`):** 4/4 new autonomous scenarios verified live on an isolated server (`127.0.0.1:3250`) and disposable SQLite DB:
  1. Consultation booking auto-advanced `crm_leads.stage` (`new -> inspection_scheduled`) + queued Frappe update.
  2. Completing earliest task updated `crm_leads.next_action` to the next pending task.
  3. Verifying UTR **automatically converted** the lead to Owner + Property + 4 onboarding tasks (`stage = 'won'`) and queued `/activate/<token>`; `/api/auth/activate` rejected short passwords (`400`), activated (`200`), blocked reuse (`400`), and `/api/auth/login` succeeded (`200`).
  4. Exception Queue surfaced a `503` dead-lettered Frappe item with context and resumed it cleanly to `delivered` (`CRM-LEAD-0001`).
- **Untested / External Dependencies:** Live Resend email delivery, live Frappe Cloud instance, live Meta WhatsApp Business templates, and live Exotel telephony remain untested without live vendor credentials.
