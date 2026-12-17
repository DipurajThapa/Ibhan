# Product scope, status and completion plan

**Code baseline:** `b96b64f`, reviewed 17 December 2026. This is a code and documentation inventory, not evidence of a live deployment or paying customers. Read [current status](../CURRENT_STATUS.md) for evidence limits and the [product specification](../../specs/IBHAN-01/PRODUCT.md) for journeys.

Status key: **Implemented** means code and a user or staff route exist; **Connected** means a live external service has been verified; **Operationally proven** means real staff and customers completed the work with measured outcomes. This repository mainly establishes the first level.

## Scope

Ibhan serves Joka owners needing vacant care, occupied-home support, repairs and rental management; prospective tenants searching and applying for homes; residents reporting repairs; and staff coordinating that work. Property sales and resale are outside current scope.

| Capability | Code status at this baseline | Remaining proof or work |
| --- | --- | --- |
| Public service site, guides, CMS and newsletter | Implemented | Verify live search, content accuracy and subscriber delivery separately. |
| Owner and tenant lead intake, CRM routing and tasks | Implemented | Measure actual response, lead quality, acquisition cost and conversion. |
| Rental listing, visit, application and leasing flows | Implemented | Verify owner mandates, fresh availability, photos, total charges, real visits, owner choice and handover. |
| Owner, resident, agent and admin portals | Implemented | Observe a full nontechnical operator journey and customer access on the deployed host. |
| Staff onboarding, coordinator creation, offer decisions, handover, quotes and statements | Controls exist in `OperationsAndOnboardingPanel.tsx` | The handover control can submit all checks as true with placeholder meter text; tenancy close uses a fixed deposit note. Require actual evidence and reconciliation. Older documents saying these controls are absent are superseded. |
| Account activation and tenancy end | Implemented | Validate delivered activation links, renewal, exit inspection, deposit settlement and access revocation. |
| Email | Adapter implemented; simulation without `RESEND_API_KEY` | Configure live provider and verify acceptance, inbox arrival, bounce and retry. |
| WhatsApp, Exotel and Frappe CRM | Adapters, webhooks and CRM outbox implemented | Real accounts, configuration, approved templates, mapping, consent, delivery and failure recovery remain unverified here. |
| Gemini chat | Optional model call with grounded fallback | Configure key, test live model and human takeover; AI voice agent is not implemented. |
| Document vault and erasure endpoint | Implemented | Vault files remain on local disk. Review encryption, backup, retention, access and legal process. |
| SQLite backup and health | Local snapshot command and basic queue/backup fields | Schedule off-host encrypted database and file copies, restore test, alerting and capacity measurement. |
| Accounting and owner funds | Payment references, manual verification, expense states and statements | Full invoices, bank reconciliation, trust ledger, reversals and dispute process are not established. |
| Commercial evidence | No verified metrics in repository | Collect paying-owner count, company fees, retention, acquisition cost, hours and contribution per home. |

## Priority order

1. **Protect records and funds:** configure a persistent host, encrypted off-host database and file backups, restore test, dedicated vault signing secret, payee confirmation and manual bank reconciliation procedure.
2. **Prove one complete operating cycle:** have a nontechnical coordinator and finance reviewer complete owner onboarding, inspection, repair approval, invoice, statement, rental handover and tenancy close in a controlled pilot. Capture exceptions and time spent.
3. **Turn on one communication channel at a time:** live email first, then WhatsApp, CRM or telephony when volume justifies them. Distinguish queued, simulated, provider-accepted and customer-received outcomes.
4. **Close lifecycle gaps:** design renewal, exit, deposit settlement, complaint and reversal workflows with the people responsible for them. Test cross-account access and failed cases.
5. **Prove the market and unit economics:** sell a clearly scoped, priced package in a small number of Joka societies; measure fees collected, work per home, travel, retention and referrals before widening coverage or adding more AI and dashboards.

## Release evidence to keep

- Tested commit, environment, sample account roles, database path and deployment URL.
- One full owner and one full rental transaction completed through screens by a nontechnical operator, with genuine authorizations and bank references checked outside the software.
- Scheduler run, provider delivery evidence, failure alert, retry and opt-out checks for each enabled channel.
- Off-host database **and** file restore on a clean machine; access checks across two unrelated owners and residents.
- Paid pilot results that separate company revenue from owner rent and deposits.

The dated [CRM walkthrough](02-CRM-Walkthrough-Report.md) and [automation report](03-Workflow-Optimization-and-Automation-Report.md) document synthetic checks at their original baselines. They should not be presented as live-provider or market validation.
