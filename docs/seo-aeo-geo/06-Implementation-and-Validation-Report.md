# 06 - Implementation Summary and Independent Validation Report

> **Historical document notice (17 December 2026):** This dated research, content plan or validation report is a snapshot. Recheck external facts, search data, public claims and implementation against current source before publication or a campaign. See [current implementation and readiness](../CURRENT_STATUS.md).

**Date:** 2026-12-16  
**Project Directory:** `C:\Siyawat\Ibhan Interiors\Ibhan PM\Ibhan`  
**Build & Runtime Target:** Next.js 16.5.1 (Turbopack, `cacheComponents: true`, `partialPrefetching: true`), React 19.3.1, TypeScript, embedded `node:sqlite`

---

## 1. Summary of Changes Implemented

### 1.1 Technical SEO, Crawler Governance and Privacy Hardening
1. **`src/app/layout.tsx`:** Updated root document language attribute from `lang="en"` to `lang="en-IN"` to match regional Indian English content and schema language tags.
2. **`next.config.ts`:**
   - Expanded `htmlLimitedBots` to include `oai-search`, `cohere`, `meta-external`, `webindexer`, and `applebot` alongside existing search and preview crawlers so `<head>` metadata is rendered synchronously.
   - Added HTTP response headers after the global rule for private operational and bearer-token routes (`/admin`, `/agent`, `/owner`, `/tenant-support`, `/agreements`, `/payments`, `/appointments`, `/newsletter`): `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`, and `X-Robots-Tag: noindex, nofollow`.
3. **`src/app/robots.ts`:** Added explicit allow/disallow directives for `Googlebot`, `Bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Applebot`, and `*` (`allow: "/"`, `disallow: ["/api/"]`) while leaving `noindex` pages crawlable so search engines observe `noindex` tags and headers.
4. **`src/lib/seo/metadata.ts`:**
   - Resolved explicit absolute `alternates.canonical` and `openGraph.url` values using `new URL(path, SITE_CONFIG.siteUrl).toString()`.
   - Added optional `follow?: boolean` for unindexed recovery pages (`noindex, follow`) and enforced `referrer: "no-referrer"` on `index: false` pages.
5. **`src/lib/repositories/rentalListingsRepository.ts` & `src/app/rentals/[slug]/page.tsx`:**
   - Replaced `SELECT *` on public rental queries (`listPublished`, `getPublishedBySlug`) with `PUBLIC_LISTING_COLUMNS`, excluding internal columns (`confidential_owner_json`, `property_id`, `brokerage_terms`) from public queries.
   - Added `redactPublicText()` inside `mapPublicRow()` to prevent accidental exposure of flat/unit numbers or 10-digit phone numbers in public listing titles, descriptions, or eligibility text.
   - Added `getUnavailableVerifiedBySlug(slug)` and removed `listAllAdmin()` from the public `[slug]` route.
   - Fixed `generateMetadata()` for reserved/rented listings to return descriptive `noindex, follow` metadata (`Currently Unavailable`) and explicit `noindex, nofollow` on 404 responses.
   - Enriched public `Apartment` JSON-LD with `@id`, `containedInPlace`, `floorSize` (`FTK`), `image`, `amenityFeature`, and `Offer` (`businessFunction`, `seller`).
6. **`src/lib/seo/structuredData.ts`:**
   - Upgraded `businessSchema()` to `@type: ["LocalBusiness", "RealEstateAgent"]` with `description`, `currenciesAccepted: "INR"`, `contactPoint`, and `knowsAbout`.
   - Enriched `serviceSchema()` (`serviceType`, structured `Place` in `areaServed`) and `articleSchema()` (`articleSection`, `inLanguage: "en-IN"`, `isAccessibleForFree: true`).
   - Added `faqSchema(faqs, path)` to emit `FAQPage` JSON-LD matching the exact Q&As rendered visibly on `/`, `/property-management`, and `/rental-management`.
7. **`src/lib/formatDate.ts` & `scripts/site-check.mjs`:**
   - Replaced the single `U+2014` fallback in `formatDate.ts` with `"-"`.
   - Extended `scripts/site-check.mjs` to audit `/agent`, `/owner`, and `/appointments/manage` alongside `/admin`, `/tenant-support`, and `/newsletter/unsubscribe`, verify `X-Robots-Tag: noindex` and `Referrer-Policy: no-referrer` headers on private routes, and fail if an em dash appears in rendered public HTML.

### 1.2 Page Copy, AEO Answers, Corridor Content and Internal Linking
1. **`src/data/services.ts`:** Refined FAQ answers on `/` and `/rental-management` for standalone extractability, added Joka (`700104`) and Purple Line commuter coverage FAQ on `/`, and added an FAQ explaining standard 11-month Leave and License agreements versus multi-year registered leases in West Bengal.
2. **`src/app/page.tsx`, `src/app/property-management/page.tsx`, `src/app/rental-management/page.tsx`:** Wired `faqSchema()` alongside each visible `FaqAccordion` and strengthened cross-links from `/property-management#scope` to the monsoon checklist and `/rental-management`.
3. **`src/app/rentals/page.tsx`:** Added the `"Renting in Joka: what to know"` informational section (`#joka-rental-guide`) covering Purple Line Metro commute stations (Joka to Majerhat), upfront monthly and move-in cost breakdowns, and society NOC / police verification guidance with links to `/blog/joka-metro-corridor-and-gated-societies-guide`, `/blog/what-joka-housing-societies-ask-before-tenant-move-in`, and `/rental-management`.
4. **`src/app/about/page.tsx`:** Clarified why Ibhan focuses active daily operations on Joka (`700104`) while assisting tenants commuting along the Joka to Majerhat corridor toward Behala, Taratala, New Alipore, and Tollygunge, and linked directly to `/property-management`, `/rental-management`, and `/rentals`.
5. **`src/app/blog/[slug]/page.tsx`:** Added a visible `"Editorial accountability"` notice confirming review by the Ibhan Joka Operations Desk and clarifying educational scope versus formal tax/legal counsel.
6. **`src/lib/db/starterArticles.ts` & `src/lib/db/seedArticles.ts`:** Added the 5th starter guide, `"Joka and the Purple Line corridor: a flat owner's guide"` (`joka-metro-corridor-and-gated-societies-guide`, 55-char title, 153-char summary, reusing unused `public/images/card-maintenance.webp`), and added idempotent `seeded_starter_articles` tracking so new starter guides seed once without re-inserting staff-deleted articles.
7. **`docs/SEO_MAINTENANCE.md` & `docs/seo-aeo-geo/01..06`:** Updated maintenance documentation and produced the complete six-part strategy, research, mapping, 90-day growth, and validation suite.

---

## 2. Three Independent Final Review Passes

### Pass 1: Brand, Human Voice and Customer Experience Review
- **Checks performed:** Inspected all edited copy in `src/data/services.ts`, `src/app/rentals/page.tsx`, `src/app/about/page.tsx`, `src/app/blog/[slug]/page.tsx`, `starterArticles.ts`, and `docs/seo-aeo-geo/*.md`. Verified zero em dashes (`Select-String -Pattern "\u2014"` returned 0 matches across `src/` and `docs/seo-aeo-geo/`), plain spoken Indian English, active voice, and transparent distinction between verified Joka (`700104`) field operations and commuter context.
- **Result:** Passed. Responsive 390px and 1440px layouts, zero duplicate photography across core pages, and single-line desktop section headings (`H2`) passed automated Chromium assertions.

### Pass 2: Technical SEO, AEO and GEO Review
- **Checks performed:** Audited live SSR output on `http://localhost:3001` as `Googlebot/2.1` and `OAI-SearchBot/1.0`, verified `/robots.txt` rules, `/sitemap.xml` completeness (17 URLs including the 5th guide and 3 verified starter rentals), canonicals (`https://ibhan.in/...`), `lang="en-IN"`, gzip script budgets (`155 KB` to `159 KB` <= `230 KB`), and JSON-LD types (`LocalBusiness`/`RealEstateAgent`, `Service`, `BreadcrumbList`, `FAQPage`, `Apartment`, `BlogPosting`).
- **Minor issue caught & fixed during validation:** Initial TypeScript check flagged a stray `tone="white"` prop passed to `EnquirySection` in `src/app/rentals/page.tsx` and an exact quoted em-dash literal in `01-SEO-AEO-GEO-Audit.md`; both were corrected and re-verified cleanly before final build.
- **Result:** Passed (`scripts/site-check.mjs`: `17 pages and 22 links checked. No problems found.`).

### Pass 3: Engineering, Privacy and Business Scope Review
- **Checks performed:** Verified `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, and `Cache-Control: no-store, private` via HTTP requests against `/admin`, `/appointments/manage`, `/agreements/sign/test-tok`, and `/payments/test-tok`. Verified `rentalListingsRepository.ts` no longer loads `confidential_owner_json` or internal notes in public queries, verified unverified listings stay blocked (HTTP 404), verified no sales/resale pages or CTAs were introduced, and verified all 14 Playwright E2E tests (CRM lead capture, newsletter segmentation, RBAC, 10-stage rental lifecycle, appointment conflict checks, blog CMS create/delete) pass cleanly.
- **Result:** Passed (`14/14` Playwright tests passed in `2.1m`).

---

## 3. Automated Verification Results (Observed After Final Code Edits)

| Check | Command Run | Outcome |
|---|---|---|
| ESLint | `npm run lint` | Passed (0 errors) |
| TypeScript check + production build | `npm run build` (`next build`, 69/69 routes) | Passed (exit code 0; TypeScript passed in 11.5s, 69 routes compiled) |
| Crawled SEO, links, headers & script budget | `node scripts/site-check.mjs http://localhost:3001` | Passed: 17 sitemap URLs, 22 internal links, 6 private pages (`X-Robots-Tag` + `Referrer-Policy: no-referrer`), JSON-LD, zero em dashes, 155-159 KB scripts; `"No problems found."` |
| AI search crawler (`OAI-SearchBot/1.0`) HTML check | Node `fetch` against 9 routes on port 3001 | Verified `lang="en-IN"`, exact absolute canonicals, and clean single `<h1>` across all routes |
| Full E2E test suite | `npx playwright test --timeout=60000` | Passed: **14/14** tests in `tests/e2e/funnels-security.spec.ts` and `tests/e2e/site.spec.ts` (`2.1m`) |

---

## 4. Items Requiring Owner Approval Before Production / External Action

1. **External Profile & Citation Publishing (`05-90-Day-Content-and-Brand-Growth-Plan.md`):** Google Business Profile setup/verification, Bing Places import, Apple Business Connect, Indian directory listings, and local partner outreach are documented as ready-to-approve drafts; nothing was published externally.
2. **Production Domain, Consoles & Mail Sender:** Configure live DNS for `https://ibhan.in`, DNS TXT verification in Google Search Console and Bing Webmaster Tools, verified Resend sender domain for transactional/Owner Notes emails, and `NEXT_PUBLIC_SITE_URL` / secrets in production `.env`.
3. **Consent-Aware Analytics Expansion:** Current first-party event logging works without third-party cookies. If Google Analytics 4 is added post-launch, update `/privacy` and add an explicit non-essential analytics consent banner matching existing privacy promises.
4. **Git Push to Remote (`origin/main`):** Changes remain local on `main` pending final user confirmation before pushing externally.
