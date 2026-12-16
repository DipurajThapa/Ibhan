# IBHAN-01 — Product Specification: Ibhan Property Management Website

## 1. Overview & Authority
Ibhan Property Management provides residential property care, rental administration, and supervised repair coordination across **Joka, South Kolkata** — focusing primarily on **Godrej Se7en**, **DTC Southern Heights**, **PS The 102**, IIM Joka / Diamond Park, and residential houses and flats in Joka.

Target customers:
- House, property, and apartment owners holding vacant investment flats or living outside Kolkata/abroad.
- Owners preparing flats for rental or seeking verified tenants without chasing brokers or societies.
- Verified current residents (served exclusively through the authenticated **Resident Portal**).
- Ibhan staff administrators (served via the authenticated **Blog CMS & CRM Console** at `/admin`).

Visual styling follows **Ibhan Brand Guidelines v1.0** paired with a sunlit, Warm Linen editorial architectural layout (borderless architectural photography, crisp hairline dividers, and generous clearspace).

---

## 2. Brand Identity & Design Tokens (`src/styles/ibhan-tokens.css`)
- **Primary:** Deep Plaster (`#262924`)
- **Secondary:** Slate (`#5B7186`), Deep Slate (`#3D5266`), Dark Slate Light (`#8FA3B5`), Tint Slate (`#EEF1F4`)
- **Accent:** Brushed Brass (`#D4943A`, hover `#C0822D`, dark `#E09F3E`), fill-only with Charcoal Ink (`#1E211D`), max 1 per viewport
- **Surfaces:** Warm Linen (`#F5F3EE`), Pure White (`#FFFFFF`), Natural Stone (`#EAE6DD`), Hairline Pebble (`#D8D3C7`)
- **Typefaces:** `Plus Jakarta Sans` + `Inter` (`tabular-nums`, `₹`), body `>= 16px`, `1.65` line-height, `<= 720px` prose measure.

---

## 3. Sitemap & Authenticated Portals

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Editorial architectural hero (`01/02/03` switcher), Quick Brief & Callback dock, Joka Communities Bento Gallery, Owner Pathways, Proof Switcher, How it works, live Ibhan Blog magazine preview, Owner Notes newsletter, FAQs, Consultation CTA |
| `/property-management` | Public | Categorized Property Management Hub merging **Vacant & Occupied Care**, **Property Care Assessment Lead Form** (`#property-assessment`), **Maintenance & Repairs Estimate Form** (`#maintenance`), **Scope & Extra Costs**, and live **Owner guides** from the blog |
| `/rental-management` | Public | Tenant placement, **Rental Readiness & Rent Range Lead Form** (`#rental-assessment`), KYC & police verification coordination, move-in inventory, direct-to-owner rent |
| `/blog` | Public | Live SQLite-backed Joka Homeowner Blog with topic filters and keyword search |
| `/blog/[slug]` | Public | Full editorial article page with `BlogPosting` JSON-LD, **Article Checklist Lead Capture**, and related reading |
| `/about` | Public | Local Joka focus, responsibility table, coverage zones, and **15-Minute Coordinator Call Lead Form** (`#book-coordinator`) |
| `/contact` | Public | 3-step owner enquiry & WhatsApp desk |
| `/tenant-support` | **Authenticated (`tenant`)** | Resident Portal for verified Joka residents to log repair requests (`IBH-TNT-...`) and view synced technician assignments & coordinator updates |
| `/admin` | **Authenticated (`admin`)** | Staff **Automated Lead Pipeline & Follow-Up Tasks** CRM, Owner Enquiries/Callbacks, Resident Repairs sync, Newsletter Subscribers CSV export, and Blog CMS |
| `/newsletter/unsubscribe`, `/privacy`, `/terms` | Public | Opt-out & legal compliance pages |

> Both **Blog** (`/blog`) and navigation links are exposed in the sticky Warm Linen `<header>` and Deep Plaster `<footer>`, with `Staff sign in` (`/admin`) and `Resident Portal` (`/tenant-support`) cleanly behind role-based authentication.
