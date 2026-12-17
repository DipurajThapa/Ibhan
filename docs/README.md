# Documentation index

**Current baseline:** [`CURRENT_STATUS.md`](CURRENT_STATUS.md) records implementation and readiness at `b96b64f` (17 December 2026). Start there when a dated document conflicts with current code.

| Document | How to use it |
| --- | --- |
| [`../README.md`](../README.md) | Current local setup, configuration and checks. |
| [`CURRENT_STATUS.md`](CURRENT_STATUS.md) | Present implementation, evidence limits and remaining work. |
| [`../specs/IBHAN-01/PRODUCT.md`](../specs/IBHAN-01/PRODUCT.md) | Current product scope and journeys. |
| [`../specs/IBHAN-01/TECH.md`](../specs/IBHAN-01/TECH.md) | Current architecture and verification boundary. |
| [`GOOGLE_SHEETS_SETUP.md`](GOOGLE_SHEETS_SETUP.md) | Optional Google Sheets mirroring from SQLite. |
| [`SEO_MAINTENANCE.md`](SEO_MAINTENANCE.md) | Ongoing editorial and site checks. |
| [`product/01-Product-Scope-Status-and-Completion-Plan.md`](product/01-Product-Scope-Status-and-Completion-Plan.md) | Detailed product inventory; read its status against `CURRENT_STATUS.md`. |
| `product/02-*`, `product/03-*` | Synthetic walkthrough and optimization reports from 17 December; historical evidence. |
| [`Independent-readiness-2026-12-16.md`](Independent-readiness-2026-12-16.md) | Independent review of an earlier baseline; historical findings, some since addressed. |
| `business-automation-plan/` | Earlier audit, requirements and backlog. The 16 December baseline predates owner, agent, leasing and messaging work in current code. Use for original rationale, not a current missing-feature list. |
| `frappe-crm-strategy/` | Pre-implementation integration design and cost assumptions. The current repository already includes an outbox, webhook and adapters; a live Frappe instance is still unverified. |
| `seo-aeo-geo/` | Dated research, content plan and implementation report. Recommendations need fresh validation before public claims; the report is a snapshot. |

For every proposed feature, distinguish **implemented code**, **synthetic test**, **live integration**, and **customer outcome**. The last two require evidence outside this repository.
