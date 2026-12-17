# CRM Workflow Walkthrough — Step-by-Step Report with Dashboard Captures

> **Historical document notice (17 December 2026):** This report records the code and synthetic checks at the stated date and baseline. Some findings have since changed. It does not establish live-provider delivery, customer adoption or current launch readiness. See [current implementation and readiness](../CURRENT_STATUS.md).

**Run:** 17 Dec 2026 · isolated server (`127.0.0.1:3240`), disposable SQLite DB, mock Frappe CRM, synthetic data only, no external sends.
**Re-run:** `node scripts/crm-walkthrough.mjs serve` then `node scripts/crm-walkthrough.mjs step <1-8>`; `... final` for full-page captures.
**Screenshots folder:** `C:\Users\Lenovo\.gemini\antigravity\brain\fb172169-b976-4f57-8d84-1d3f0c92393a\walkthrough\`

All 8 steps passed. Each step ran as a separate process; state carried through a small JSON file.

| # | Step | What was done | Observed result | Dashboard change captured |
| --- | --- | --- | --- | --- |
| 1 | Lead intake | NRI owner web form (+ separate homepage callback) | Lead `IBH-LD-261217-Y2PT` score **100 / high**, routed to Senior Joka Coordinator, 3 tasks. Callback `IBH-CBK-261217-0RTW` score 65 / medium. Outbox: 2 pending | `step1-lead-intake-overview/pipeline.png` — Leads 0→2, High priority 1, follow-up tasks 5 |
| 2 | Dedup + qualification | Re-submitted same lead as `098300-66554`; staff moved New → Contacted → Qualified | Duplicate **merged into same reference** (no new lead/tasks); both PATCH 200 | `step2-*` — stage tile moves New→Qualified |
| 3 | Visit booking | Owner consultation booked for 2026-12-18 10:00–11:00 IST | `IBH-APT-261217-GIX9` created (201). Lead stayed `qualified` (see note A) | `step3-*-operations.png` — appears in Scheduled Consultations (1) |
| 4 | Agreement + payment | Agreement issued; client signed on public page; UPI UTR submitted | Agreement 201; **onboarding blocked with 400** while payment unverified | `step4-client-agreement-signed.png`, `step4-client-utr-submitted.png` (client view) + admin shots |
| 5 | Payment verification | Admin matched UTR against statement | `reference_submitted` → **verified**, receipt `RCP-202612-0001` | `step5-*-operations.png` |
| 6 | Owner onboarding | Converted lead; 4 checklist tasks completed | Property `PROP-0001-…` **activated**; lead → **Won / Onboarded**; owner login works | `step6-*` + **`step6-owner-portal.png`** (owner sees Flat 7C, Active) |
| 7 | CRM sync | Ran job runner | Outbox **5 delivered, 0 dead-letter**; Frappe lead `CRM-LEAD-0001` status **Converted**, score 100, priority high | `step7-*-operations.png` |
| 8 | AI chat + WhatsApp opt-out | NRI chat with phone; WhatsApp `STOP.`; message after STOP; human handoff | Lead `IBH-LD-261217-GFV3` captured (score 90); STOP → **opted_out**; next message → **blocked_do_not_contact**; handoff requested | `step8-*-pipeline.png` |

Final state: `final-overview-fullpage.png`, `final-pipeline-fullpage.png`, `final-operations-fullpage.png`.
Pipeline tiles at the end: **New 2, Onboarded 1**; 3 leads; 9 pending follow-up tasks.

## Notes and friction observed

- **A. Booking does not advance the stage for owner consultations.** Only `site_walkthrough` and `property_visit` bookings move a lead to *Inspection Scheduled* (`appointmentsRepository.ts` ~line 376). This is by design for rentals, but staff may expect owner consultations to advance too. Decide the rule; if wanted, include `owner_consultation`.
- **B. AI-chat leads are saved as "Website Chat Visitor".** The agent captures phone but not name unless asked. Add a name prompt before capture, or let staff rename inline.
- **C. Admin header says "Blog CMS & Homeowner CRM".** It is now the operations console; rename to match its scope.
- **D. Frappe outbox panel is far down the Operations tab.** Surface a small sync-health badge in the header (pending / dead-letter) so failures are visible without scrolling.
- **E. Onboarded lead still shows 4 pending tasks** in the pipeline card (onboarding checklist tasks counted). Confirm whether those should show as complete after property activation.
- **F. Rental journey was not part of this walkthrough.** It is covered by the Playwright suite (`funnels-security.spec.ts`: application → hold → approval → closure → handover). A screenshot walkthrough for it is a sensible next module.

## Verdict

PASS for owner acquisition → agreement → payment → onboarding → CRM sync → AI/WhatsApp consent. Findings A–F are usability items, not correctness defects.
