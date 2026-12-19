# IBHAN-02 — Owner onboarding: audit, target flow and build plan

**Code baseline:** `b16430d` on `main`, audited 19 December 2026 by source inspection. Nothing in this file is deployed until `docs/CURRENT_STATUS.md` says so.

**Why this matters:** the owner record is the source for every rental listing and every tenancy. If the app does not know who the owner is, what authority they gave, and which flats they hold, a listing can go live without consent and a 10-flat owner cannot be served without retyping data.

**Scope:** the owner side only, from first contact to an active, listable property. Renting (listing to tenancy) is the next aspect and is covered only where it consumes owner data (section 6).

---

## 1. What exists today (audit)

Status key: **Built** works end to end in code and has an e2e test. **Partial** exists but misses something stated. **Missing** has no code.

### 1.1 Lead generation and outreach

| Capability | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Inbound owner forms (contact, service pages, callback, chat) create a CRM lead with score, priority, coordinator and follow-up task | Built | `src/lib/crm/workflowEngine.ts`, `src/app/api/leads/route.ts`, `crm_leads` in `src/lib/db/schema.ts:128` | None for inbound |
| Owner personas (NRI, vacant investor, joint owner, portfolio investor) | Partial | `LEAD_PERSONAS` in `src/lib/crm/types.ts:57` | Persona is a label only; no field for how many flats the owner holds, so a portfolio lead looks like a 1-flat lead |
| Returning-contact match by phone and email | Built | `workflowEngine.ts:715`, `crm_contacts` | None |
| UTM and funnel attribution | Built | `src/lib/analytics/`, `funnel_events` | None |
| Outbound prospecting (lists of owners in target societies, outreach log, do-not-contact, sequence) | **Missing** | Lead stages start at `new` (`types.ts:31`); no prospect table or outreach activity type | Staff cannot record a cold or referral owner before they fill a form, so outreach effort and conversion are invisible |
| Society or tower targeting | **Missing** | `locality` is free text | Cannot answer "how many owners in Godrej Se7en have we contacted" |

### 1.2 Consent, authority and contract

| Capability | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Property management agreement with token link, typed name, IP, timestamp, SHA hash | Built | `src/lib/repositories/agreementsRepository.ts:40-90, 330-395` | One flat per agreement; template is fixed text v1.0 |
| Onboarding fee via UPI with UTR, staff bank verification, receipt | Built | `src/lib/repositories/paymentsRepository.ts` | Fee amount equals `monthly_fee` (`agreementsRepository.ts:369`), so there is no separate one-time fee |
| Hard gate: signed agreement and verified payment before owner account, or audited override | Built | `onboardingRepository.ts:93-108` | None |
| WhatsApp consent flag on lead | Built | `crm_leads.whatsapp_consent` | Not carried to the owner account; no email or call consent; no consent text version or timestamp (DPDP Act 2023 expects a record of what was consented to — verify with counsel) |
| **Authority to rent** (owner mandate to list, show, select tenant, sign leave and licence) | **Missing** | Agreement text covers care visits and repairs only (`agreementsRepository.ts:62-89`). Rental listing sets `owner_auth_confirmed = 1` silently on owner submit (`src/app/api/owner/listings/route.ts:104`) and the flag is **never checked** when staff publish (`rentalListingsRepository.ts:221, 272` check `verified` only) | A staff member can publish a listing for a flat whose owner never authorised renting |
| Proof of ownership (sale deed, mutation, tax bill), owner ID, bank account for rent, NRI power of attorney | **Missing** | `DOCUMENT_CATEGORIES` in `src/lib/storage/documentVault.ts:6` has tenant KYC, NOC, police, agreement, photo, invoice only | Nothing proves the signer owns the flat or where rent should go |
| Co-owners and joint owners | Partial | `co_owner` role is honoured in `propertyAccess.ts:6` and approvals | No code path ever inserts a `co_owner`, so joint owners cannot get access or sign |

### 1.3 Account, roles and property registration

| Capability | Status | Evidence | Gap |
| --- | --- | --- | --- |
| Lead converts to owner user + property + 4 onboarding tasks, with activation email | Built | `onboardingRepository.ts:34-273`; e2e `tests/e2e/funnels-security.spec.ts:198` | — |
| Role and object-level access (`primary_owner`, `co_owner`, `assigned_agent`, `active_tenant`) | Built | `src/lib/security/propertyAccess.ts`, `property_stakeholders` | — |
| **Owner with many flats** | Partial | Existing owner email is reused (`onboardingRepository.ts:118-128`), but one lead creates exactly one property and a converted lead short-circuits (`:58`) | A 10-flat owner needs 10 separate leads, 10 agreements and 10 fee payments. No "add flat to existing owner" path |
| Onboarding task completion | Partial | `completeTask` (`onboardingRepository.ts:289`) | One click marks done with no note, photo or document; same risk as the handover trap in `CLAUDE.md`. Checklist lacks ownership proof, bank details and listing data |
| `users.property_reference` | Legacy | `schema.ts:11`, set to locality on convert | Single string per user; must not be used for multi-flat logic |

### 1.4 Owner dashboard and who updates it

| Capability | Status | Evidence | Gap |
| --- | --- | --- | --- |
| `/owner` shows properties, inspections, quote approvals, statements, agreements, receipts; owner can submit a listing | Built | `src/components/owner/OwnerPortalClient.tsx`, `operationsRepository.getOwnerDashboard` (`:330`) | — |
| **Scale to 10 flats** | Partial | Fixed limits across all flats combined: 30 inspections, 30 approvals, 24 statements, 20 agreements, 20 payments (`operationsRepository.ts:358-384`) | With 10 flats, 24 statements cover about 2.4 months; older months silently disappear. No per-flat filter, no portfolio totals |
| **Edit property details** (by owner or property manager) | **Missing** | Only writes to `properties` are create, `unit_number` backfill and `status` (`grep "UPDATE properties"`) | Neither owner nor coordinator can correct society, floor, area, furnishing, parking or photos. Listing data is retyped per listing (`owner/listings/route.ts:85`) |
| Change history (who changed what) | Partial | `security_audit_logs` records events, not field values | Cannot show "rent updated by coordinator on 12 Dec" on the dashboard |

**Summary:** inbound capture and the agreement-payment gate are solid. The four gaps that block the stated goal are: (1) no outbound outreach record, (2) no authority-to-rent consent and no ownership or bank evidence, (3) one lead equals one flat, so portfolio owners do not fit, and (4) no editable property profile shared by owner and property manager.

---

## 2. Target flow

```
Prospect ──► Lead ──► Qualified ──► Property audit visit ──► Proposal ──► Mandate signed ──► Fee verified
   (outreach)   (form or staff)     (flats counted)      (per flat)        (1 agreement, N flats)
                                                                            │
          Owner account (one per person) ◄──────────────────────────────────┘
                 │
                 ├── Property 1 … Property N  (each: profile, evidence, checklist, status)
                 │
                 └── Listing-ready when: profile complete + authority to rent + evidence verified
```

### 2.1 Stages and exit criteria

| # | Stage | Record and state | Who acts | Exit criterion (checkable) |
| --- | --- | --- | --- | --- |
| 1 | Prospect | `owner_prospects.status = 'new'` | Staff | Name, phone, society, source recorded; phone not on do-not-contact |
| 2 | Outreach | `prospect_touches` rows | Staff | Each call, WhatsApp, visit or referral logged with outcome; max 4 touches in 21 days before `paused` |
| 3 | Lead | `crm_leads.stage = 'new'` | Owner or staff | Prospect converts to a lead with `units_declared` (number of flats) |
| 4 | Qualified | `contacted` → `qualified` | Coordinator | Owner identity confirmed on call; each flat captured as a draft property with society and unit |
| 5 | Audit visit | `inspection_scheduled`, baseline inspection per flat | Coordinator | Inspection record with photos and meter reading per flat |
| 6 | Proposal | `proposal_sent` | Staff | Package stated; onboarding fee per flat = INR 3 × recorded sq ft |
| 7 | Mandate | `agreements.status = 'signed'` | Owner (and co-owners) | One agreement lists all flats, scope per flat (care, rental, both) and explicit **authority to rent** clauses; every co-owner named on the title has signed |
| 8 | Fee | `payments.status = 'verified'` | Owner + finance | One-time onboarding fee verified against bank statement; receipt issued |
| 9 | Onboarding | `properties.status = 'onboarding'` per flat | Coordinator | Every checklist item closed **with evidence** (document, photo or note); ownership proof and rent bank account verified |
| 10 | Active | `properties.status = 'active'` | System | All items closed; flat now eligible for listing if rental scope is on |

### 2.2 Consent records (what is stored)

Each consent is a row, never a boolean: `consent_type` (`contact_whatsapp`, `contact_email`, `contact_call`, `management_mandate`, `rental_authority`, `data_processing`), `scope` (property id or all), `text_version`, `granted_by_user_id`, `granted_at`, `ip`, `withdrawn_at`. Listing publication and outreach messages read these rows.

---

## 3. Roles and the one-flat versus ten-flat rule

The model is **one owner account, many properties, one membership row per property**. The same screens serve both cases; what changes is grouping and bulk actions.

| Situation | Treatment |
| --- | --- |
| 1 flat | Dashboard opens straight to that flat. One agreement, one fee. |
| 2 to 4 flats | Dashboard shows a flat switcher plus combined "needs your action" list. One agreement with a schedule of flats. |
| 5 or more flats (portfolio) | Portfolio view first: per-flat row with status, occupancy, rent, open approvals, last visit. Bulk approve quotes under a limit the owner sets. Statement per flat plus one consolidated monthly statement. Owner can add a delegate. |
| Joint ownership | Each title holder is a `co_owner` member. Expense approval goes to members with `can_approve_expenses`. Mandate counts as signed only when all named title holders sign. |
| NRI owner | Adds POA holder as `delegate` (view and approve, not sign mandate unless POA document verified). |

### 3.1 Permission matrix

| Action | primary_owner | co_owner | delegate | assigned_agent (property manager) | admin |
| --- | --- | --- | --- | --- | --- |
| View flat, reports, statements | Yes | Yes | Yes | Yes (assigned flats) | Yes |
| Edit profile facts (area, furnishing, parking, rules) | Yes | Yes | Propose | Yes | Yes |
| Edit commercial terms (expected rent, deposit, tenant preferences) | Yes | Yes | Propose | Propose → owner confirms | Yes |
| Approve repair quote | If `can_approve_expenses` | If `can_approve_expenses` | If granted | No | Override with reason |
| Grant or withdraw authority to rent | Yes | Yes (all must agree) | No | No | No |
| Close onboarding item | No | No | No | Yes, with evidence | Yes, with evidence |
| Publish listing | No | No | No | No | Yes, only if gate passes |

"Propose" means the change is stored as pending and shown to the owner, who confirms or rejects. Every saved change writes `property_change_log (property_id, field, old_value, new_value, changed_by, role, changed_at, confirmed_by)`, which the dashboard shows as "Updated by …".

---

## 4. Data changes

All additive, using the existing `ensureColumn` pattern in `src/lib/db/schema.ts`.

| Table | Change | Reason |
| --- | --- | --- |
| `owner_prospects` (new) | name, phone, email, society, tower, units_estimate, source (`referral`, `society_event`, `cold_call`, `portal`, `walk_in`), status, assigned_to, do_not_contact, lead_id | Outreach before a form exists |
| `prospect_touches` (new) | prospect_id, channel, outcome, notes, next_touch_at, actor | Measurable outreach |
| `crm_leads` | `units_declared INTEGER DEFAULT 1` | Size the deal at qualification |
| `properties` | owner_user_id is **not** added (membership stays in `property_stakeholders`); add floor, area_sqft, furnishing, parking, pets_allowed, preferred_tenant, expected_rent, expected_deposit, available_from, profile_completed_at, rental_scope | One profile reused by every listing |
| `agreement_properties` (new) | agreement_id, property_id, scope, fee_inr | One mandate covers many flats |
| `agreement_signers` (new) | agreement_id, user_id or name, role, signed_at, ip | Co-owner signatures |
| `owner_consents` (new) | as section 2.2 | Auditable consent |
| `property_change_log` (new) | as section 3.1 | Shared editing with history |
| `onboarding_tasks` | `evidence_document_id`, `evidence_note`, `required_evidence` (`document`, `photo`, `note`) | No click-only completion |
| `DOCUMENT_CATEGORIES` | add `ownership_proof`, `owner_id`, `bank_mandate`, `power_of_attorney`, `society_authorisation` | Evidence for stage 9 |
| `property_stakeholders.stakeholder_role` | allow `delegate` | NRI and family representatives |

---

## 5. Build plan (work packages)

Each package is one PR, ships behind no flag, and is done only when its checks pass with `npx tsc --noEmit`, `npm run lint`, `npm run build:check` and the named Playwright spec.

| WP | Outcome | Main files | Done when (pass/fail) |
| --- | --- | --- | --- |
| **WP1** Dashboard scales per flat (built with this spec; `tests/e2e/owner-portfolio.spec.ts`) | Owner with 10 flats sees full history per flat | `operationsRepository.getOwnerDashboard`, `OwnerPortalClient.tsx` | Test seeds 10 properties × 12 monthly statements for one owner; `/api/owner/dashboard?propertyId=X` returns 12 for that flat; unfiltered response includes all 10 properties and a per-flat summary row |
| **WP2** Listing needs owner authority (built; `owner_consents`, e2e in `funnels-security` and `owner-portfolio` specs) | No listing can be published without a recorded rental authority | `rentalListingsRepository.ts` (`create`, `update`), owner listings route, admin listings route | API test: staff `PATCH status=published, verified=true` on a listing whose property has no `rental_authority` consent returns 409; with consent it returns 200. Owner submit records a consent row with text version |
| **WP3** Editable property profile with history | Owner and assigned property manager update the same profile; owner sees who changed what | new `PATCH /api/properties/[id]`, `property_change_log`, owner portal and agent workspace forms | Agent edit of `area_sqft` shows on owner dashboard with "Updated by"; agent edit of `expected_rent` stays pending until owner confirms; tenant and unrelated owner get 403 |
| **WP4** Many flats per owner | Add flats to an existing owner and one mandate for N flats | `onboardingRepository`, `agreementsRepository`, admin pipeline UI | Admin adds 3 flats to one lead; one agreement lists 3 flats; after sign + verified fee, 3 properties exist under one owner account with 3 checklists |
| **WP5** Evidence-backed onboarding checklist | Checklist cannot close without evidence; ownership, ID, bank and authority items added | `onboardingRepository.completeTask`, `documentVault`, admin panel | Closing a `document` item without an uploaded file returns 400; property turns `active` only when all items have evidence |
| **WP6** Co-owners and delegates | Joint owners and POA holders get access and sign | `agreement_signers`, `propertyAccess.ts`, activation | Mandate with 2 title holders stays `partially_signed` until both sign; delegate can view but cannot grant rental authority |
| **WP7** Outbound prospecting | Staff log prospects and touches and convert to leads | new admin tab, `owner_prospects`, `prospect_touches` | Report shows per society: prospects, touches, leads, signed mandates; a `do_not_contact` prospect cannot receive a logged touch |

Order: WP1 and WP2 (both done) (small, remove real risk today), then WP3 (unlocks listings), WP4, WP5, WP6, WP7.

### 5.1 Measures to watch once live

Collected from the tables above, reported weekly in the admin console:

- Prospect → lead rate and lead → signed mandate rate, per society and per source.
- Median days from qualified to active, target under 14 days (proposed default).
- Share of active flats with a complete profile (target 100% before listing).
- Share of onboarding items closed with evidence (target 100%).
- Listings published without rental authority (target 0, enforced by WP2).

---

## 6. Hand-off to renting (next aspect)

Renting starts only when a property has `rental_scope` on, an active `rental_authority` consent, and `profile_completed_at` set. The listing form then pre-fills from the property profile instead of retyping, and any later change to rent or deposit goes through the owner-confirm rule in 3.1. The renting audit (listing, visits, applications, offers, leave and licence, deposit, handover, renewal, exit) is the next document in this series.

## 7. Decisions

Decided by the business owner on 19 December 2026:

1. **Onboarding fee:** INR 3 per sq ft of the flat's carpet or built-up area, charged once per flat. WP4 computes it from `properties.area_sqft` (so the area must be recorded before the mandate is issued) and stores it per flat in `agreement_properties.fee_inr`. Which area basis (carpet or built-up) appears on the mandate is still to be confirmed.
2. **Bulk quote approval limit for portfolio owners:** decided later. Until then every paid repair needs a per-quote approval, as the current agreement says (Rs. 0 threshold).
3. **Signature method:** typed-name electronic acceptance, as today (name, timestamp, IP and document hash). WP6 keeps this method for co-owners. No Aadhaar eSign work is planned.
