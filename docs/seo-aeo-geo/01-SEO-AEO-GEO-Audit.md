# 01 - SEO, AEO, GEO and Technical Privacy Audit

> **Historical document notice (17 December 2026):** This dated research, content plan or validation report is a snapshot. Recheck external facts, search data, public claims and implementation against current source before publication or a campaign. See [current implementation and readiness](../CURRENT_STATUS.md).

**Project:** Ibhan Property Management (`C:\Siyawat\Ibhan Interiors\Ibhan PM\Ibhan`)
**Primary Domain Target:** `https://ibhan.in` (configured in `SITE_CONFIG.siteUrl` in `src/config/site.ts`)
**Primary Geography:** Joka (`700104`), Kolkata, with commuter demand context across South-West and South Kolkata
**Business Scope:** Residential Property Management, Rental Management, and Owner-Verified Rental Placement (property sales and resale remain strictly out of scope)

---

## 1. Verified Business Context vs. Assumptions

| Category | Verified Fact in Codebase / Public Copy | Strategic Inference / Requires Owner Confirmation |
|---|---|---|
| Legal & brand identity | Ibhan Property Management (`ibhanproperty@gmail.com`, `+91 96119 87667`), office corridor at Godrej Se7en, Joka, Kolkata, West Bengal 700104, open Monday to Saturday, 9:30 am to 6:30 pm IST (`src/config/site.ts`). | Verify registered business entity name and GST/professional credentials before publishing legal citations externally. |
| On-ground service coverage | Godrej Se7en, DTC Southern Heights, PS The 102, IIM Joka, Diamond Park, and nearby Joka residences (`src/config/site.ts`, `src/data/services.ts`). | Expansion of direct on-site inspection service beyond Joka 700104 (into Thakurpukur, Behala, New Alipore, Tollygunge) requires operational staffing approval before making active field-coverage claims. |
| Core product model | Vacant flat care, occupied family home support, supervised repairs with written owner approval, owner-verified rental listings (`/rentals`), 10-stage Rental CRM, Resident Portal, Owner Portal, and Coordinator Workspace. | Live Google Search Console, GA4, Bing Webmaster Tools, and Google Business Profile accounts do not yet have recorded external baseline metrics in this repository. |
| Privacy & technical foundation | Embedded `node:sqlite`, Next.js 16.5.1 with `cacheComponents: true`, first-party funnel event logging (`/api/analytics/event`), CSRF origin validation, RBAC portals, and zero third-party ad trackers. | Production TLS termination, custom domain DNS (`ibhan.in`), and Resend production domain verification depend on hosting setup. |

---

## 2. Audit Findings, Evidence and Remediation Status

### Summary Severity Register

| ID | Area | Finding & Evidence | Business Impact | Action Implemented | Status |
|---|---|---|---|---|---|
| AUD-01 | Technical Privacy & Referrer Security | `next.config.ts` applied `Referrer-Policy: strict-origin-when-cross-origin` globally and did not emit HTTP `X-Robots-Tag: noindex, nofollow` on portals (`/admin`, `/agent`, `/owner`, `/tenant-support`) or bearer-token pages (`/agreements/sign/[token]`, `/payments/[token]`, `/appointments/manage`). | Token links shared by email or WhatsApp could leak URL paths via `Referer` headers or rely solely on HTML meta tags against non-HTML fetches. | Added an overriding header rule in `next.config.ts` and `referrer: "no-referrer"` in `src/lib/seo/metadata.ts` for all private/token routes (`Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`). | Fixed and verified |
| AUD-02 | Section 15 Rental Data Isolation | `src/lib/repositories/rentalListingsRepository.ts` previously used `SELECT *` on public listing queries, and `src/app/rentals/[slug]/page.tsx` called `listAllAdmin()` to inspect rented/reserved slugs. | Risked loading internal columns (`confidential_owner_json`, `property_id`, `brokerage_terms`) into server component memory during public requests and risked soft-404 metadata gaps on rented flats. | Added `PUBLIC_LISTING_COLUMNS`, `mapPublicRow` (redacting accidental flat/unit numbers or 10-digit phone numbers), and `getUnavailableVerifiedBySlug(slug)` plus explicit `noindex, follow` metadata on unavailable recovery pages and `noindex, nofollow` on 404s. | Fixed and verified |
| AUD-03 | AI Search & Grounding Crawler Governance | `src/app/robots.ts` had only a wildcard `userAgent: "*"` block, and `next.config.ts` `htmlLimitedBots` omitted newer AI search bot tokens (`OAI-SearchBot`, `Cohere`, `Meta-External`, `Applebot`). | AI search engines and grounding fetchers lacked explicit permission clarity separate from `/api/` restrictions and risked receiving streamed Suspense shells instead of complete synchronous `<head>` metadata. | Updated `src/app/robots.ts` with explicit allow rules for `Googlebot`, `Bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Applebot`, and `*`, while keeping `/api/` disallowed and leaving `noindex` pages crawlable so crawlers observe `noindex`. Expanded `htmlLimitedBots` in `next.config.ts`. | Fixed and verified |
| AUD-04 | Structured Data Depth (GEO & AEO) | `src/lib/seo/structuredData.ts` used generic `@type: "LocalBusiness"`, lacked `FAQPage` schema on FAQ pages (`/`, `/property-management`, `/rental-management`), lacked `floorSize` / `containedInPlace` / `amenityFeature` / `LeaseOut` businessFunction on `/rentals/[slug]`, and omitted `inLanguage` / `isAccessibleForFree` on `BlogPosting`. | Search engines and AI answer systems had less explicit entity typing (`RealEstateAgent`), fewer verified Q&A extractions, and weaker residential apartment attributes on rental landing pages. | Upgraded `businessSchema()` (`["LocalBusiness", "RealEstateAgent"]`, `contactPoint`, `knowsAbout`, `currenciesAccepted: "INR"`), added `faqSchema()` strictly matching visible `FaqAccordion` content, and enriched `serviceSchema()`, `articleSchema()`, and `Apartment` JSON-LD. | Fixed and verified |
| AUD-05 | Canonical & Language Consistency | `src/app/layout.tsx` declared `<html lang="en">` instead of `en-IN`, and `src/lib/seo/metadata.ts` passed relative `path` values for `canonical` and `og:url`. | Less explicit Indian English regional signal and reliance on framework metadata resolution rather than explicit canonical strings. | Updated `lang="en-IN"` in `src/app/layout.tsx` and resolved explicit absolute `new URL(path, SITE_CONFIG.siteUrl).toString()` in `src/lib/seo/metadata.ts`. | Fixed and verified |
| AUD-06 | Content Depth & Corridor Clarity | `/rentals` had listings and a requirement form but lacked an educational Joka renting overview; `/about` lacked direct contextual links to `/property-management`, `/rental-management`, and `/rentals`; `STARTER_ARTICLES` lacked a dedicated guide to Joka and the Purple Line Metro corridor. | Prospective tenants and outstation owners lacked self-contained local context connecting Metro connectivity, society clearances, upfront costs, and Ibhan's Joka focus. | Added the `"Renting in Joka: what to know"` AEO section on `/rentals`, expanded local corridor clarity and internal links on `/about` and `/property-management`, enriched FAQs in `src/data/services.ts` (corridor coverage and 11-month Leave and License vs registered lease), and published `joka-metro-corridor-and-gated-societies-guide`. | Fixed and verified |
| AUD-07 | Typography Hygiene | `src/lib/formatDate.ts` previously returned a Unicode em dash (`U+2014`) for empty dates. | Violated the editorial guideline prohibiting em dashes across application copy and rendered HTML. | Replaced with `"-"` in `src/lib/formatDate.ts` and added an automated em dash check inside `scripts/site-check.mjs`. | Fixed and verified |
| AUD-08 | External Discovery & Analytics Consoles | No external Google Business Profile, Bing Places, Google Search Console, GA4, or Bing Webmaster Tools telemetry exists inside the codebase (`06` & `05`). | Organic impressions, clicks, map-pack visibility, and external third-party citations are zero-data until profiles are verified and launched. | Prepared ready-to-approve GBP, Bing Places, and directory specs in `05-90-Day-Content-and-Brand-Growth-Plan.md` and established the measurement matrix in Section 5 below. | Pending owner approval & production launch |

---

## 3. Technical SEO, Core Web Vitals and Rendering Audit

1. **Rendering Strategy (`next.config.ts` & route modules):**
   - `cacheComponents: true` and `partialPrefetching: true` serve fast static shells for marketing routes while keeping live CMS articles (`/blog`, `/blog/[slug]`) and verified rentals (`/rentals`, `/rentals/[slug]`) fresh at request time via `await connection()`.
   - `htmlLimitedBots` detects search and AI crawlers so `<head>` metadata (title, meta description, canonical, Open Graph, robots) renders synchronously inside `<head>` without client Suspense streaming gaps.
2. **Script Weight & Image Performance:**
   - Verified via `scripts/site-check.mjs` across all 16 public URLs (including the 5th guide after rebuild): gzipped JavaScript payload sits between **155 KB and 159 KB** per page, well below the **230 KB** script budget (`SCRIPT_BUDGET_KB = 230`).
   - All marketing assets (`public/images/*.webp`) are served via `next/image` with AVIF/WebP negotiation (`formats: ["image/avif", "image/webp"]`), explicit `sizes` attributes, `fetchPriority="high"` strictly on hero/above-the-fold images, and descriptive `alt` text checked by `scripts/site-check.mjs`.
3. **Sitemap (`src/app/sitemap.ts`) Hygiene:**
   - Dynamically reads published blog posts (`blogRepository.listPublishedPosts()`) and verified published rentals (`rentalListingsRepository.listPublished()`).
   - Automatically excludes drafts, unverified listings, reserved/rented flats, `/admin`, `/agent`, `/owner`, `/tenant-support`, `/agreements/sign`, `/payments`, `/appointments/manage`, and `/newsletter/unsubscribe`.
4. **Rental Listing Lifecycle & Privacy (`Section 15`):**
   - Verified listings cannot move to `status = "published"` unless `verified = 1` (`rentalListingsRepository.ts` lines 185 and 236).
   - Once a property is reserved (`hold_pending_approval`) or `rented`, it disappears immediately from `/rentals` and `/sitemap.xml`. Direct visits to its old `/rentals/[slug]` URL serve a clean HTTP 200 recovery page with `<meta name="robots" content="noindex, follow">` linking visitors to available Joka flats instead of a broken 404.
   - Public SQL queries exclude `confidential_owner_json`, `property_id`, and internal `brokerage_terms`. No flat/unit numbers or private owner phone numbers appear in HTML, JSON-LD, meta tags, or `MEDIA_ASSETS` alt text.

---

## 4. AEO and GEO Readiness Assessment

1. **Answer Engine Optimization (AEO):**
   - Native `<details>` accordions (`FaqAccordion.tsx`) keep full answers in the server-rendered DOM, paired with aligned `FAQPage` JSON-LD on `/`, `/property-management`, and `/rental-management`.
   - Service breakdowns (`ServiceTransparencyMatrix.tsx`) clearly separate **What is included**, **What costs extra**, **How it works**, and **What the owner provides**, enabling accurate extraction of cost factors and step-by-step workflows without marketing fluff.
   - Every FAQ answer is written to remain intelligible if extracted standalone, naming Ibhan Property Management, Joka (`700104`), and concrete conditions (written approval before repair spend, direct bank/NRO rent transfer, local police district checks).
2. **Generative Engine Optimization (GEO):**
   - **Entity consistency:** Business name, phone (`+91 96119 87667`), email (`ibhanproperty@gmail.com`), address (`Godrej Se7en, Joka, Kolkata, West Bengal, India - 700104`), hours, and core Joka societies align across `src/config/site.ts`, footer UI, `/contact`, `/about`, and JSON-LD `@id: https://ibhan.in/#business`.
   - **Crawler distinction:** `src/app/robots.ts` explicitly welcomes search/grounding agents (`Googlebot`, `Bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Applebot`) while disallowing `/api/`. If Ibhan later decides to opt out of foundational model training while retaining search/citation visibility, adding dedicated `Disallow: /` rules specifically for `GPTBot` or `Google-Extended` is documented as a separate policy toggle without blocking `OAI-SearchBot` or `Googlebot`.
   - **`llms.txt` stance:** Kept omitted for this release because no major search or AI platform documents `llms.txt` as a ranking or citation requirement; priority remains clean semantic HTML, accurate Schema.org markup, transparent editorial notes, and earned third-party local citations.
   - **Content integrity:** Zero hidden prompt instructions, zero cloaked AI pages, and zero fabricated statistics or reviews. Every regulatory note (Kolkata Police tenant verification, Section 393 of the Income-tax Act 2025 effective 1 April 2026 for NRI rent TDS) links directly to primary or reputable public references and carries a transparent editorial disclaimer.

---

## 5. Measurement Baseline and AI Visibility Benchmark Protocol

Because live external consoles (Google Search Console, GA4, Bing Webmaster Tools, Google Business Profile) are not yet connected to a live production domain in this environment, **zero synthetic baseline traffic, ranking, or citation figures are reported here**.

### 5.1 Pre-Launch Telemetry Already Built Into the Platform
- **First-party funnel store (`src/app/api/analytics/event/route.ts` & `funnel_events` table):** Records public page landing tags (`utm_source`, `utm_medium`, `utm_campaign`, `gclid`, `fbclid`, `journey_id`), listing views, enquiry submissions, consultation/visit bookings, and newsletter opt-ins without leaking PII or tracking private portals.
- **CRM attribution & deduplication (`src/lib/crm/`):** Links enquiries across pages to original source campaigns and calculates response SLAs.

### 5.2 Day-0 External Setup Checklist (On Production Launch)
1. **Google Search Console (`https://ibhan.in`):** Verify via DNS TXT record, submit `https://ibhan.in/sitemap.xml`, inspect indexing of all 5 `/blog/[slug]` articles and active `/rentals/[slug]` pages, and monitor Core Web Vitals (`LCP <= 2.5s`, `INP <= 200ms`, `CLS <= 0.1` at 75th percentile).
2. **Bing Webmaster Tools:** Import verified GSC property and enable IndexNow only when dynamic rental inventory changes frequently.
3. **Google Analytics 4:** Enable only with updated cookie/analytics consent controls if non-essential scripts are introduced; otherwise continue using privacy-safe server-side UTM/`journey_id` tracking and add a GA4 measurement ID only after consent-banner validation.
4. **Google Business Profile Insights:** Track Discovery vs. Direct searches, phone clicks, website clicks, and direction/area enquiries once GBP verification completes.

### 5.3 Monthly AI Search and Answer Visibility Benchmark (25 Core Queries)
Run these exact queries manually in logged-out/incognito sessions across **Google Search (plus AI Overviews)**, **Bing Search / Copilot**, **ChatGPT Search**, **Gemini**, and **Perplexity**, recording `Date | Platform | Query | Location Context | Ibhan Mentioned (Y/N) | Cited URL | Competing Businesses`:

1. `property management company in Joka Kolkata`
2. `vacant flat management services in Godrej Se7en Joka`
3. `who manages vacant flats in DTC Southern Heights Joka`
4. `PS The 102 Joka flat maintenance and rental management`
5. `NRI property management services in Joka South Kolkata`
6. `trusted property manager near IIM Calcutta Joka`
7. `rental management service in Joka Kolkata`
8. `2 BHK flat for rent in Godrej Se7en Joka verified`
9. `3 BHK flat for rent in PS The 102 Joka`
10. `3 BHK flat near IIM Joka DTC Southern Heights rent`
11. `how to manage a flat in Kolkata from abroad or Bengaluru`
12. `do tenants have to deduct TDS on rent paid to NRI owner in 2026`
13. `what papers do Joka housing societies ask before tenant moves in`
14. `Kolkata Police tenant verification rules and form for Joka flats`
15. `monsoon care checklist for closed flat in Kolkata`
16. `how to prevent damp and mould in vacant Kolkata apartment`
17. `property management fees in Kolkata vs traditional brokers`
18. `how are repairs approved when a property manager manages my flat`
19. `should rent go directly to NRI owner NRO account`
20. `11 month leave and license vs registered lease in West Bengal`
21. `best residential societies near Joka Metro station for families`
22. `Kolkata Metro Purple Line Joka to Majerhat stations connectivity`
23. `property management companies in South West Kolkata Behala Thakurpukur`
24. `flat inspection and photo reporting service for absentee landlords Kolkata`
25. `what to check before buying a resale or new flat in Joka Kolkata` *(informational educational visibility benchmark only; no sales service implied)*
