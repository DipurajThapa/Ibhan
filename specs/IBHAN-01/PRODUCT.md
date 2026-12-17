# IBHAN-01 — Product specification

**Code baseline:** `b96b64f`, reviewed 17 December 2026. This describes application capabilities, not live customer adoption or service performance. See [current status](../../docs/CURRENT_STATUS.md) for readiness and external dependencies.

## Product and audience

Ibhan serves owners of vacant, family and rented homes around Joka, Kolkata, including people who live in another city or country. A prospective tenant can discover an available flat, arrange a visit and apply. An existing resident can report a repair. Coordinators and staff manage the resulting work.

The owner-facing promise is a named local contact, scheduled visits with dated records, written repair quotes before paid work, clear handover and statements, and rent sent to the owner-designated account. Actual delivery must be verified property by property. Property sales and resale are outside the current product.

## Current journeys

| Journey | Entry and controls | Human or external dependency |
| --- | --- | --- |
| Owner enquiry | Public service pages and forms create a CRM lead, assignment, follow-up and reference. | Coordinator confirms scope, price, authority and service capacity. |
| Owner onboarding | Staff can issue an agreement, review a submitted payment reference, create the property and onboarding tasks; owner account activation is supported. | Agreement terms and receipt require review; funds must be checked against the correct bank account. |
| Vacant or occupied home care | Coordinator records inspections; staff records repair quotes, expense state and statements; owner sees reports and can approve or reject quotes. | Physical visit, photographs, vendor work, invoices and owner communications need real evidence. |
| Rental discovery and visit | Published, verified listings appear publicly; visitors can search, book, reschedule or cancel, and apply. | Staff confirms owner mandate, availability, total charges and visit attendance. |
| Leasing and handover | Staff can record offers, reservations, applicant decisions, agreements, payment references, tenancy closure and handover checklist. | Owner choice, ID checks, society and police paperwork, bank settlement and keys need human verification. |
| Resident support | Authenticated resident can submit a repair with an optional attachment and see updates. | Duty coverage, technician dispatch and completion evidence are operational responsibilities. |
| Contact and follow-up | Email, WhatsApp, Exotel, Gemini chat and Frappe CRM have optional integration code. | Live credentials, provider approval, delivery, consent and support ownership are unverified in this repository. |

## Route map

| Route | Audience and purpose |
| --- | --- |
| `/`, `/property-management`, `/rental-management`, `/about`, `/contact` | Public owner acquisition and service explanation. |
| `/rentals`, `/rentals/[slug]` | Public rental discovery and listing details; unverified or draft homes do not appear as available. |
| `/blog`, `/blog/[slug]`, `/newsletter/unsubscribe` | Guides, subscription and opt-out. |
| `/appointments/manage`, `/agreements/sign/[token]`, `/payments/[token]`, `/activate/[token]` | Token-based appointment, agreement, payment-reference and account-activation journeys. Tokens are private. |
| `/owner` | Owner property, inspection, repair approval and statement views. |
| `/tenant-support` | Resident repair history and request form. |
| `/agent` | Assigned visits, consultations and inspection entry. |
| `/admin` | Lead pipeline, rental and booking controls, owner and resident operations, communication exceptions, subscribers and blog editor. |
| `/privacy`, `/terms` | Public notices and website terms. |

## Product boundaries and next proof

- A normal fresh database contains no published sample rental stock; `IBHAN_DEMO_SEED=true` is for disposable demonstrations only.
- The staff interface has controls for owner conversion, coordinator creation, handover and statements. One complete, nontechnical, real service cycle still needs observation.
- The current application records payment references and allows staff verification; it does not automatically reconcile a bank feed or maintain a full owner trust ledger.
- Tenancy end controls exist, but renewal, exit inspection, deposit settlement and dispute handling are not a proven full lifecycle. The current handover control can mark all checks complete with placeholder meter text, and tenancy close submits a fixed deposit note; neither is physical or financial proof.
- Do not describe a simulated email, mock Frappe sync, stored WhatsApp message or AI fallback as a delivered customer interaction.

The source of truth for implementation readiness is [`docs/CURRENT_STATUS.md`](../../docs/CURRENT_STATUS.md). The earlier business automation and Frappe strategy files are dated design records.
