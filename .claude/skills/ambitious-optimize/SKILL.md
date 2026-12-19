---
name: ambitious-optimize
description: Optimize or refactor for order-of-magnitude gains rather than small tweaks. Use when asked to speed up, optimize, refactor, simplify, or reduce cost of any part of the app.
---

# Ambitious optimization

The target is a 10x or larger gain. A small tweak ships only after the larger options have been measured or ruled out with evidence, because marginal changes add risk without moving the outcome.

1. Measure a baseline you can re-run: build time, route TTFB, Playwright duration, query time, bundle size, or lines of code for a refactor.
2. List candidate changes from four angles:
   - Speed: where the time goes, from a profile rather than a guess.
   - Altitude: the end outcome (an owner gets a statement, a lead gets a reply), and whether a whole step can be removed instead of made faster.
   - Depth: what a SQLite, Next.js rendering or web performance specialist would check first, such as indexes and N+1 queries, static versus dynamic rendering, caching and payload size.
   - Range: techniques from other fields that fit better, such as batching, precomputation or a queue.
3. Rank the candidates by expected gain over effort, and build the largest one that is safe to ship.
4. Re-run the same measurement and `verify-change`, and report both numbers.
