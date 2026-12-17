# 02 - Brand Positioning, Messaging and Content Guidelines

> **Historical document notice (17 December 2026):** This dated research, content plan or validation report is a snapshot. Recheck external facts, search data, public claims and implementation against current source before publication or a campaign. See [current implementation and readiness](../CURRENT_STATUS.md).

**Brand:** Ibhan Property Management  
**Home Base:** Godrej Se7en, Joka, Kolkata, West Bengal 700104  
**Voice Standard:** Clear, grounded, attentive Indian English. No em dashes, no inflated adjectives, no generic AI openings, and no unsupported claims.

---

## 1. Brand Positioning Framework

### Brand Positioning Statement
For residential flat owners, NRI landlords, joint owners, and tenants in Joka and nearby South-West Kolkata, Ibhan Property Management is a locally stationed property and rental operations partner that handles scheduled visits, supervised repairs, and tenant placement with dated photographic proof, written pre-spend quotes, and direct-to-owner bank rent transfers. Unlike national property portals that only list enquiries or informal brokers who disappear after key handover, Ibhan works inside the same few residential societies daily so every inspection, technician visit, and society notice is followed through on the ground.

### Unique Value Proposition (UVP)
**Local execution you can verify from anywhere:** one named Joka coordinator, dated room and meter photos after every visit, itemised written repair quotes approved before work begins, and rent paid directly into your own bank or NRO account.

### Brand Promise
We look after your home in Joka as carefully as you would if you lived next door, and we show you written and photographic proof before you approve a rupee or hand over a key.

### Recommended Taglines (By Placement Context)
1. **Primary Editorial Hero / Brand Headline:** *Your Joka home, quietly cared for.* (Already established on `/`)
2. **NRI & Outstation Landing Copy:** *Local hands in Joka. Written proof wherever you live.*
3. **Rental Management & Tenant Trust:** *Verified homes, clear terms, rent straight to your bank.*
4. **Google Business Profile & Directory Short Descriptor:** *Residential property care, repairs, and rental management in Joka, Kolkata.*
5. **Owner Notes Newsletter:** *Practical checklists for Joka flat owners.*

---

## 2. Core Messaging Pillars and Service Boundaries

| Pillar | What We Say | Proof Point Required |
|---|---|---|
| **1. Proof Over Promises** | Every visit generates dated photos of rooms, walls, balcony drains, and the electricity meter. | Sample visit log, repair quote, and statement formats on `/` (`EditorialStatement`), plus real logs in Owner Portal. |
| **2. Approval Before Spend** | Paid repair work never begins without an itemised written quote approved by you (except emergency shutoff to prevent water or electrical damage). | Quoted-to-approved workflow (`owner_approvals` table) and Service Transparency Matrix on `/property-management`. |
| **3. Rent Direct to Owner** | Tenants pay rent and security deposits directly to your bank or NRO account. Ibhan tracks due dates, payment references, and receipts separately from brokerage or fees. | Transparent ledger rules in `/rental-management` FAQs and Owner Portal statements. |
| **4. Tight Local Radius** | Focusing daily field work on Joka (Godrej Se7en, DTC Southern Heights, PS The 102, Diamond Park) keeps travel short so coordinators arrive on schedule and stay while technicians work. | `COVERAGE_ZONES` and realistic travel notes grounded in `src/config/site.ts`. |
| **5. Verified, Conflict-Free Rentals** | Only owner-authorised, physically inspected flats go live on `/rentals`. Listings lock cleanly when reserved or rented so tenants never waste trips on phantom properties. | `verified = 1` publication gate, 10-stage Rental CRM, and unavailable-listing recovery page. |

### Clear Differentiation Without Unsupported Attacks
- **Versus listing portals (`99acres`, `Magicbricks`, `NoBroker`):** Portals pass leads to multiple callers and stop at contact sharing. Ibhan shows the flat in person, checks documents, prepares society and police paperwork, records move-in photos, and stays available after move-in.
- **Versus traditional local brokers:** Informal brokers focus primarily on finding a tenant and moving on. Ibhan handles ongoing vacant care, pre-monsoon damp checks, tenant repair coordination through the Resident Portal, and structured handover/exit audits.
- **Versus informal neighbours holding spare keys:** Neighbours can open a door in an emergency, but cannot manage monthly meter logs, itemised contractor quotes, GST/NRO rent tracking, or formal society compliance deadlines.
- **Scope clarity for customers:** Ibhan handles **property management** (vacant flat care, occupied family home support, supervised repairs), **rental management** (end-to-end tenancy coordination), and **verified rental placement**. Ibhan does **not** run resale brokerage, classifieds ads, or developer sales.

---

## 3. Customer-Segment Value Propositions and Journey Map

| Segment | Core Concern / Barrier | Targeted Value Proposition | Primary Entry Page & CTA | Funnel Journey (`Awareness -> Retention`) |
|---|---|---|---|---|
| **Individual / Resident Flat Owners** | Lack of reliable technicians, missed society notices, or needing help while travelling. | One dependable Joka contact for upkeep, pre-monsoon checks, and supervised technicians with upfront quotes. | `/property-management` ("Ask about your home") | Search repair/care -> Review What Covers matrix -> Short enquiry -> Walkthrough -> Scope agreement -> Monthly photo logs. |
| **Joint & Co-Owners** | Misunderstandings over repair approvals, rent receipts, or who holds keys. | Shared written records: every co-owner sees the same dated visit photos, quotes, and one-page monthly statement. | `/property-management` ("Jointly owned or multiple flats") & `/about` | Compare responsibilities table -> Book 15-min call -> Written scope & authorised approver list -> Unified reporting. |
| **NRIs & Outstation Owners** | Time zones, NRO/Section 393 TDS confusion, dampness going unnoticed, unauthorised entry. | Fixed-day visits, society gate authorisation letter, GST/NRO-compatible direct rent payment, and WhatsApp/email updates. | `/blog/managing-joka-flat-from-another-city-or-abroad` & `/about` | NRI guide / search -> Consultation call booking -> Society gate letter & key handover -> Ongoing remote Owner Portal updates. |
| **Multi-Flat Residential Investors** | Coordinating turnarounds between tenants, brokerage transparency, yield erosion from delays. | Seamless transition between Rental Management (when tenanted) and Vacant Flat Care (between tenancies) from one local desk. | `/rental-management` & `/property-management` | Rental yield / society compliance guide -> Portfolio consultation -> Standardised handover -> Active tenancy + turnaround care. |
| **Prospective Tenants & Families** | Fake or outdated online listings, surprise charges, unreturned deposits, unresponsive landlords. | Owner-verified flats with rent, deposit, and society maintenance stated upfront, guided viewings, and move-in photo records protecting deposits. | `/rentals` & `/rentals/[slug]` ("Book a guided property visit") | Search flat for rent in Joka -> Filter `/rentals` -> Calendar slot booking -> Guided visit -> Application & agreement -> Resident Portal support. |
| **Prospective Flat Buyers** *(Educational audience only)* | Understanding Joka gated society norms, Purple Line commute reality, and post-handover upkeep costs before buying. | Objective local checklists on society rules, monsoon resilience, and what to budget for upkeep or renting out later (no sales brokerage offered). | `/blog/joka-metro-corridor-and-gated-societies-guide` | Informational research -> Corridor & society guides -> Subscribe to Owner Notes -> Convert later into Property or Rental Management after possession. |

---

## 4. Human-Centred Writing Standards (Indian English)

### Tone Rules
1. **Plain spoken Indian English:** Write "flat", "society office", "electricity meter", "geyser", "leave and license", "bank or NRO account", and "working hours". Do not import US idioms ("HOA", "realtor", "turnkey white-glove concierge").
2. **Concrete nouns before adjectives:** Say "dated photos of each room and the electricity meter" instead of "comprehensive transparent reporting ecosystem".
3. **Empathetic, active voice:** Acknowledge real owner frustrations ("Leaving a key with a neighbour works until a pipe leaks") and state clearly who does what ("We visit on the agreed day and send dated photos").
4. **Punctuation discipline:**
   - **Never use em dashes.** Replace with commas, colons, parentheses, or split into two crisp sentences.
   - Avoid exclamation marks in service copy and articles.
5. **Strictly banned phrases and patterns:**
   - No AI boilerplate ("In today's fast-paced real estate landscape", "look no further", "delve into", "seamless", "holistic", "elevate your living", "unlock value", "peace of mind" repeated as a crutch, "game-changer", "comprehensive suite").
   - No guaranteed ranking or occupancy claims ("guaranteed 100% rent in 7 days").
   - Never mention Ibhan in every paragraph; put the reader's flat and decision first.

### Approved Terminology Reference

| Use This Term | Avoid This Term | Reason |
|---|---|---|
| Flat / apartment | Condo / unit #12B | Matches Kolkata usage and protects privacy. |
| Property management / vacant flat care | Asset stewardship / bespoke concierge | Clear search and customer intent match. |
| Owner-verified rental | Hot listing / exclusive steal | Emphasises real verification without hype. |
| Society office / committee | HOA / board | Accurate Indian housing society terminology. |
| Coordinator | Relationship ninja / concierge agent | Matches Ibhan's `/agent` workspace role accurately. |
| 11-month Leave and License (or registered lease) | Lock-tight contract | Legally accurate and avoids claiming legal counsel status. |
| Chartered accountant / advocate | Tax guru / legal team | Clear boundary on professional advice. |

---

## 5. Content Governance and Fact-Checking SOP

1. **Ownership & Accountability:**
   - Every published guide carries transparent attribution (`By Ibhan Property Management`, reviewed by the Joka Operations Desk) and a visible disclaimer distinguishing practical operational checklists from legal or tax advice.
2. **Evergreen vs. Time-Sensitive Content:**
   - **Evergreen educational guides** (pre-rental checks, monsoon preparation, society handover steps): Reviewed every **12 months** or when rules change.
   - **Regulatory & tax sections** (Kolkata Police tenant verification orders/Bondhu app updates, Section 393 Income-tax Act 2025 TDS rules for NRIs, West Bengal stamp duty norms): Reviewed every **6 months** against primary government portals (`incometaxindia.gov.in`, Kolkata Police orders, WB Metro Railway updates) and linked cleanly.
   - **Time-sensitive rental availability (`/rentals`, `/rentals/[slug]`):** Governed exclusively by database `status` + `verified = 1`. Reserved or rented flats drop out of `/rentals` and `/sitemap.xml` immediately.
3. **Meaningful Update Dates:**
   - Only bump `updatedAt` when facts, legal citations, or actionable steps change substantively (`seedArticles.ts` enforces immutable `updated_at = created_at` checks so untouched starter posts update cleanly alongside staff edits).
4. **Correction & Privacy Gate:**
   - Every blog draft passes `findPublishProblem()` (`src/lib/blog/publishRules.ts`: title <= 65 chars, summary 70-165 chars, readable English slug, non-empty `coverAlt`) and duplicate-title check before publication.
   - Every rental listing passes `redactPublicText()` and owner verification (`verified = 1` + `owner_auth_confirmed = 1`) before going live, ensuring zero flat numbers, owner contact details, or unverified pricing reach public URLs.
