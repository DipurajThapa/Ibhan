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
| `/` | Public | Hero, two services, how it works, sample reports, areas covered, questions, guides, and the call-back form (`#enquire`) |
| `/property-management` | Public | Vacant flat care and family homes (`#care`), what is covered (`#scope`), repairs (`#maintenance`), questions, and one enquiry form (`#enquire`). Repairs are part of this page, not a menu item |
| `/rental-management` | Public | What the owner decides, what is covered (`#scope`), questions, and the enquiry form (`#enquire`) |
| `/blog` | Public | Articles with topic filters and search, and the Owner Notes sign-up |
| `/blog/[slug]` | Public | Article with `BlogPosting` JSON-LD, checklist request, Owner Notes sign-up and related reading |
| `/about` | Public | Local focus, who does what, and the 15-minute call form (`#enquire`) |
| `/contact` | Public | One-step enquiry form, phone, email and WhatsApp. `?service=` and `?area=` fill in the first two answers |
| `/tenant-support` | **Authenticated (`tenant`)** | Resident Portal for verified Joka residents to log repair requests (`IBH-TNT-...`) and view synced technician assignments & coordinator updates |
| `/admin` | **Authenticated (`admin`)** | Staff **Automated Lead Pipeline & Follow-Up Tasks** CRM, Owner Enquiries/Callbacks, Resident Repairs sync, Newsletter Subscribers CSV export, and Blog CMS |
| `/newsletter/unsubscribe`, `/privacy`, `/terms` | Public | Opt-out & legal compliance pages |

> Both **Blog** (`/blog`) and navigation links are exposed in the sticky Warm Linen `<header>` and Deep Plaster `<footer>`, with `Staff sign in` (`/admin`) and `Resident Portal` (`/tenant-support`) cleanly behind role-based authentication.
