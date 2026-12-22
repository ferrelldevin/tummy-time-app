# 0022: The app's first load is one JavaScript file

Status: Accepted (Dec 15, 2026). Devin merged the install-card pull request (#109), which was the decision point this record named.

## Context
- The build plan sets a 150 KB budget (gzipped) for the JavaScript a phone must download before the first screen shows. `scripts/check-bundle-size.mjs` adds up every script and preload that `index.html` points at.
- Vite 8 bundles with Rolldown. Rolldown puts each module in a chunk by the set of entry points that reach it: the app's entry plus every screen loaded later with `lazy()` or `import()`. It does not fold code the entry already loads back into the entry's file. So the first-load code was cut into about fourteen files (`Button`, `Link`, `api`, `Spinner`, ...), one for each mix of later screens that also used it.
- That made the first-load size depend on unrelated later screens. The install card added one later file (`install/InstallScreens.tsx`). It uses buttons, links and the word catalog but not the `Alert` box or `api.ts`, so Rolldown split `Alert` and `api.ts` out into new first-load files. About half of the pull request's first-load growth (about 0.9 KB of 1 KB) was these new cuts, not new code, and after merging main the first load was 150.04 KB, over the budget.

## Decision
- One code-splitting group in `apps/web/vite.config.ts`, `{ name: "index", tags: ["$initial"] }`. `$initial` is Rolldown's own tag for "statically imported by an entry, or part of its import chain". Every such module goes into the entry's file. Screens loaded later keep files of their own, cut the usual way, and import what they need from the entry's file.
- No list of file names, so a new screen or component needs no change here.

## Results (measured on the install-card branch merged with main)
- First load: one file instead of fourteen, 143.9 KB instead of 150.0 KB gzipped. One file compresses better than fourteen, and the cross-file import and export lines are gone.
- Later screens: the same files as before, with one exception. `isSafetyBasics` (about 0.5 KB before gzip, from `packages/shared`) moves into the first load. The shared package's index file re-exports it, and that index file is on the first-load chain, so Rolldown counts it as initial.

## Options not taken
- **A group per old file (`Alert` with `Button`, `api.ts` with the shared package).** Puts back the old cuts, but by name: the next later screen can cut new ones, and every new component needs a rule.
- **Rolldown's experimental "inline common chunks".** Copies small shared code into each file that uses it and needs a runtime helper. Experimental, and bigger.
- **Raising the budget.** The growth was not new code.

## Consequences
- Any change to first-load code changes the one file's name, so a returning phone downloads the whole first load again. The service worker precaches it either way.
- A module imported by the entry, even through a re-exporting index file, is first-load code. Code meant only for a later screen must be reached only through that screen's `lazy()` or `import()`.

## Reopen if
- First-load JavaScript passes about 250 KB gzipped, where one file starts to hurt caching more than the extra files cost.
- Rolldown changes what `$initial` means, or folds entry-loaded code into the entry by itself.
