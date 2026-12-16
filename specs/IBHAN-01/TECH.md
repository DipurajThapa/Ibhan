# IBHAN-01 — Technical Specification: Ibhan Property Management Website

## 1. Architecture Overview
- **Framework:** Next.js 16.5.1 (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`) with React 19.3.1 + TypeScript 5
- **Optimization & Security:** `next.config.ts` serves AVIF/WebP image formats, response compression, security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, `Content-Security-Policy`, `Strict-Transport-Security`), immutable 1-year asset caching (`/fonts`, `/brand`, `/images`), plus `src/app/robots.ts` and `src/app/sitemap.ts`. Upkeep rules and the pre-release check: `docs/SEO_MAINTENANCE.md`.
- **Database:** Embedded SQLite via Node.js 24 built-in `node:sqlite` (`data/ibhan.db`, WAL mode, foreign keys) wrapped under `src/lib/repositories/` and `src/lib/submissions/`. Dynamic Server Components reading live SQLite (`blog`, `blog/[slug]`, `/`, `/property-management`) use `await connection()` inside `<Suspense>`.
- **Authentication & RBAC:** `scryptSync` + `timingSafeEqual` (`src/lib/auth/password.ts`) and DB-backed `sessions` with `HttpOnly`, `SameSite=Lax` cookies (`src/lib/auth/session.ts`). `requireAdminApi()` enforces `401` when unauthenticated and `403` when signed in with a non-`admin` role.

---

## 2. Database Schema (`src/lib/db/schema.ts`) & Automation (`src/lib/crm/workflowEngine.ts`)
- `users`, `sessions`: Resident (`resident.joka@ibhan.in`) & Staff Administrator (`admin@ibhan.in`) accounts seeded via `src/lib/db/seedUsers.ts`, with passwords read from `RESIDENT_PASSWORD` and `ADMIN_PASSWORD` (set in `.env.local`, never committed)
- `crm_leads`, `crm_lead_activities`, `crm_follow_up_tasks`: Unified automated lead pipeline capturing all 5 persona-specific lead forms plus mirrored `/api/enquiries` and `/api/callbacks` leads with deterministic scoring (`0–100`), SLA prioritization (`high`/`medium`/`standard`), rule-based coordinator routing, returning-contact matching, stage-change follow-up task generation, and optional webhook dispatch
- `blog_posts`: Full CMS-managed editorial posts (`status` `'draft' | 'published'`, `body_json`, `cover_image`, `featured`)
- `owner_enquiries`, `callback_requests`, `tenant_requests`: Legacy lead tables & authenticated resident repair requests (`IBH-TNT-...`, scoped to `user_id`)
- `newsletter_subscribers`, `consent_logs`: Opt-in newsletter list and DPDP consent log

---

## 3. API Routes (`src/app/api/`)
- `POST /api/leads` — Unified client lead intake executing scoring, routing, task creation, and WhatsApp link generation
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/blog`, `GET /api/blog/[slug]` — Public published Blog JSON
- `GET /api/health` — Database check reporting `postsCount`
- `GET / POST /api/tenant-requests` — Requires authenticated session (`401` unauthenticated)
- `GET /api/admin/overview` — Staff dashboard metrics (`401`/`403` guarded)
- `GET /api/admin/crm/leads` (`?format=csv`), `GET / PATCH /api/admin/crm/leads/[id]`, `GET /api/admin/crm/tasks`, `PATCH /api/admin/crm/tasks/[id]` — Protected Automated CRM Pipeline & Task APIs
- `GET / POST /api/admin/posts`, `GET / PATCH / DELETE /api/admin/posts/[id]` — Protected Blog CMS APIs
- `GET / PATCH /api/admin/crm/enquiries`, `/enquiries/[id]`, `/callbacks`, `/callbacks/[id]`, `/tenant-requests`, `/tenant-requests/[id]`
- `GET /api/admin/crm/subscribers` (`?format=csv`), `GET / POST /api/admin/crm/residents`

---

## 4. Verification Criteria
1. Zero banned localities (`Thakurpukur`, `Behala`, `Diamond Harbour`), zero `FloatingWhatsApp`, zero old Sage hexes in `src/`.
2. `npm run lint` and `npm run build` succeed with `0` errors.
3. Playwright E2E + Visual Audit verifies:
   - All public and gated routes return HTTP `200`, plus `/robots.txt` and `/sitemap.xml`.
   - `Blog` appears in both Header and Footer and navigates cleanly to `/blog` and `/blog/[slug]`.
   - Zero broken images, zero horizontal overflow (`1440px` and `390px`), single-line desktop `<h2>` headings (`height <= 60px`).
   - RBAC (`401` unauthenticated, `403` tenant on `/api/admin/**`), Blog CMS publish/live/delete lifecycle, Owner CRM persistence, and Resident Repair technician assignment sync to `/tenant-support`.
