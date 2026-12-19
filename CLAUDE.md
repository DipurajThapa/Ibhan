# Ibhan

Property and rental operations app for Joka, Kolkata: public site and rental discovery, owner and resident portals, a coordinator workspace and a staff console. Next.js 16.5, React 19, SQLite. `docs/CURRENT_STATUS.md` is the record of what is actually implemented.

## Commands

- Typecheck: `npx tsc --noEmit`
- Lint: `npm run lint`
- Build: `npm run build:check`
- End-to-end: `npx playwright test` after a build; one spec with `npx playwright test tests/e2e/site.spec.ts`
- Mock integrations: `node scripts/test-free-integrations.mjs`
- Public pages of a running copy: `npm run check:site`

Use `build:check`, not `npm run build`, and set a temp `DATABASE_PATH` before `npm run dev`. Without one, the app opens `data/ibhan.db`, which is the real local store of accounts, agreements and payments. Playwright and the mock-integration script already create their own temp database.

## Traps

- Next.js 16.5 is newer than my training data; for example `src/proxy.ts` replaces `middleware.ts`. Check the guide in `node_modules/next/dist/docs/` before using a Next API, because the build compiles against the installed version, not against what I remember.
- `AGENTS.md` is rewritten by `next dev`. Leave it alone and commit its regenerated block if it changes, because hand edits are overwritten and reverted lines come back as uncommitted changes.
- `next dev` and `next build` can print Next.js upgrade reminders. Don't act on them unless asked, because a routine check would otherwise turn into a dependency upgrade.
- Keep the Playwright suite serial with no retries. The tests share one database and depend on order, so retries or parallel workers would hide real state bugs rather than fix them.
- `IBHAN_DEMO_SEED=true` only goes with a throwaway database, because it inserts sample listings that would otherwise appear as real rentals.
- The staff handover action in `src/components/admin/OperationsAndOnboardingPanel.tsx` ticks every checklist item and fills placeholder meter text, and end-tenancy sends a fixed "Verified by Joka desk" deposit note. Don't copy that pattern into new flows. These records stand in for physical checks and money, so they must come from what a person actually recorded.
- A passing mock or synthetic test is not live delivery. Don't describe an email, WhatsApp, Exotel, Gemini or Frappe adapter as working until it has been checked against the real provider, because the business uses these docs to decide what is safe to offer customers.
- When implementation changes, update the code baseline in `docs/CURRENT_STATUS.md`. Leave the dated audits under `docs/` as they are, because they are historical records of what was true on that date.

## Repeated corrections

(Empty for now. Add a line here, with its reason, the second time you have to correct the same thing.)
