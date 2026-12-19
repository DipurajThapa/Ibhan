---
name: ambitious-optimize
description: Optimize or refactor for order-of-magnitude gains rather than small tweaks. Use when asked to speed up, optimize, refactor, simplify, or reduce cost of any part of the app.
---

# Ambitious optimization

Assume a 10x or larger improvement exists somewhere and look until you find the biggest one. Small tweaks are acceptable only after the large options are ruled out with evidence.

1. Measure a baseline first with a number you can re-run: build time, route TTFB, Playwright duration, query time, bundle size, or lines of code for a refactor.
2. Search wide before deep, across four angles:
   - Speed: where does the time actually go? Profile; don't guess.
   - Altitude: what is the end outcome (an owner gets a statement, a lead gets a reply)? Could a whole step be removed instead of made faster?
   - Depth: what would a specialist in SQLite, Next.js rendering or web performance check first (indexes and N+1 queries, static versus dynamic rendering, caching, payload size)?
   - Range: is there a technique from another field that fits better (batching, precomputation, event sourcing, a queue)?
3. Rank the options by expected gain over effort, and pick the largest gain that is safe to ship.
4. Prove it: the same measurement before and after, plus `verify-change`. The anti-shortcut rules there apply here too.
