# Keeping the website easy to find and fast

Short rules for anyone who edits the site. The code already enforces most of them.

For current implementation and launch evidence, use [current status](CURRENT_STATUS.md). Search performance and published business facts must be checked against live data; repository tests alone cannot establish them.

## Before every release

```
npm run build
npm start
npm run check:site
```

Run the last command in a second terminal. It opens every page in the sitemap and checks the page title, description, main heading, canonical address, sharing address, structured data, photo descriptions, every internal link, missing-page answers, private pages and the weight of scripts. It stops with a list if anything is wrong. To check a live copy: `npm run check:site -- https://your-address`.

## Adding a page

1. Export `metadata = pageMetadata({ title, description, path })` from `src/lib/seo/metadata.ts`. Never write canonical or sharing tags by hand. Use `index: false` for private pages.
2. Give the page one `<h1>` and a title no other page uses. Pick a question the page answers that no other page answers (see the table below).
3. Use `PageHero` or `Breadcrumbs`. They add the visible trail and its structured data together.
4. Add the address to `FIXED_PAGES` in `src/app/sitemap.ts`, and link to the page from at least one other page.
5. For a service page, add `serviceSchema` from `src/lib/seo/structuredData.ts`.

## One topic per page

| Page | What the visitor wants | Main search phrase |
| --- | --- | --- |
| `/` | A manager in Joka | property management in Joka, Kolkata |
| `/property-management` | Care for a closed or family flat, repairs | vacant flat care Joka; home repairs Joka |
| `/rental-management` | Help with renting out | rental management Joka |
| `/rentals` | Verified flats available to rent | flats for rent in Joka Kolkata |
| `/about` | Can I trust them? | Ibhan property managers Joka |
| `/contact` | Get in touch | contact Ibhan Joka |
| `/blog` | Practical guides | guides for Joka flat owners |
| Blog articles | One specific question each | the question in the headline |

If a new article would answer the same question as an old one, improve the old one. Full brand, keyword, AEO, GEO, and governance specifications live in `docs/seo-aeo-geo/`.

## Publishing an article

The staff editor refuses to publish until the headline is 65 characters or fewer, the summary is 70 to 165 characters, the web address has English letters and the cover photo is described. The rules are in `src/lib/blog/publishRules.ts`.

- Start list items with `•`. Write links as `[words](/contact)` or `[words](https://example.com)`.
- Link each article to one service page and one related article.
- Link the source of any legal, tax or police statement. Re-check those statements every six months.
- Do not state prices, numbers or results that Ibhan cannot show evidence for.
- The sitemap, reading time and "updated" date look after themselves.

## Photos

Keep originals under 2,000 pixels wide and 500 KB in `public/images`, and register them in `src/config/media.ts` with a description of what is visible. Always use `next/image` with a `sizes` value. Only the top photo of a page gets `preload`. Do not name a real building unless the photo shows it.

## Structured data

Templates are in `src/lib/seo/structuredData.ts`: the business (`LocalBusiness` and `RealEstateAgent`), services, breadcrumbs, `FAQPage` (paired strictly with visible `FaqAccordion` sections), `Apartment` / `Offer` on verified rentals, and `BlogPosting` articles. Do not add reviews, ratings, prices or opening hours that are not true and visible on the page. Never expose unit numbers or owner PII in public HTML or JSON-LD.

## Every month, after launch

- Google Search Console: indexing errors, searches that show each page, and the Core Web Vitals report (real visitors).
- Targets at the 75th percentile: main content in 2.5 s (LCP), response to a tap in 200 ms (INP), layout movement under 0.1 (CLS).
- Google Business Profile: the name, address, phone and hours must match `src/config/site.ts`.
