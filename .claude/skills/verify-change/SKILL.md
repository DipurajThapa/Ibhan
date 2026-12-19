---
name: verify-change
description: Prove a code change works with runnable pass/fail checks before calling it done. Use before reporting any task complete, opening a PR, or claiming a fix.
---

# Verify a change

Done means a check you ran passed, not that the code reads correctly.

1. Pick the checks that can fail for this change: always typecheck and lint; `npm run build:check` for anything under `src/`; the Playwright spec that covers the touched flow; `scripts/test-free-integrations.mjs` for adapters. For UI, take a screenshot of the affected page before and after, at desktop and mobile width, and compare them.
2. If the Chromium build pinned by `@playwright/test` is missing and cannot be downloaded, run the suite through a wrapper config kept outside the repo. It imports `playwright.config.ts`, sets `testDir` and `webServer.cwd` to absolute repo paths (they resolve against the config's folder), and adds `launchOptions.executablePath` for an installed Chrome. Change nothing else, so the result still measures the same suite.
3. Report each command exactly as run, with its exit code and the relevant output lines. If something could not run, say so plainly rather than counting it as passed.
4. If a check fails, fix the cause. These do not count as fixes: adding retries, raising timeouts, `test.skip`, `.only`, loosening assertions, raising lint thresholds, or `@ts-ignore`. They make the check stop measuring the thing it exists to measure.
