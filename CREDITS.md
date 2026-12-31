# Credits

## People
- Devin Ferrell: project lead.
- Muhammad: developer.
- Dr. Ajay Gupta: lab director, Hands-On Lab, Old Dominion University.
- The client and the client's clinician: content owner and medical reviewer.
- Lesson map (lesson numbers, titles, order and which lessons each one needs first): from the client's lesson map, first-round review version, used with the project lead's OK. Two titles are shortened to plain words for the reading level test (3c, 3d). The lesson words are the team's own placeholders, not hers.

## AI assistance
Planning, documents and code in this repo are produced with AI assistance (Anthropic's Claude models) and reviewed by the people above. Each pull request says what was AI-drafted.

## Standards and sources
- OWASP Application Security Verification Standard, OWASP Top 10, OWASP Cheat Sheet Series.
- NIST SP 800-63B, Digital Identity Guidelines.
- W3C Web Content Accessibility Guidelines (WCAG) 2.2.
- W3C Web Application Manifest (how relative addresses and `id` are read), used in scripts/demo-manifest.mjs.
- Michael Nygard's Architecture Decision Record format (docs/adr).
- STRIDE threat modeling (Microsoft), used in docs/threat-model.md.
- PostgreSQL documentation (roles and privileges, pg_dump, pg_restore), used for infra/db/ and the backup scripts. PostgreSQL License.
- Flesch-Kincaid grade level formula (Kincaid and others, 1975), implemented by us in apps/web/src/strings/readability.ts as an approximation.
- AHRQ PEMAT and the CDC Clear Communication Index (content checks).
- Draft lesson points (all PLACEHOLDER, not checked by a clinician) follow general public guidance, rewritten in our own words, from: American Academy of Pediatrics, HealthyChildren.org, "Back to Sleep, Tummy to Play" (https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/Back-to-Sleep-Tummy-to-Play.aspx); and NICHD Safe to Sleep campaign, "Tummy Time for a Healthy Baby" (https://safetosleep.nichd.nih.gov/safesleepbasics/tummytime). No text, image or video is copied from either.
- Corrected age (age since birth minus weeks born early) is the standard definition used in neonatal follow-up; the app shows it only as a range.

## Libraries and assets
Every library, image, font or dataset is listed here by name, with its license.

Runtime libraries
- React and React DOM (build the screens). MIT.
- Fastify (the API server). MIT.
- Zod (checks data shapes, shared by web and API). MIT.
- marked 18.2.0 (reads Markdown from lesson files into a list of parts; we turn the parts into React elements ourselves and never pass raw HTML). MIT.
- yaml 2.9.1 (reads the settings at the top of lesson files). ISC.
- react-router 8.5.1 (screen routing in the web app), with its two dependencies cookie-es and @remix-run/route-pattern. MIT.
- Drizzle ORM (drizzle-orm) 0.45.4 (database queries, always parameterized, and the migration runner). Apache-2.0.
- node-postgres (pg) 8.23.1 (connects the API to PostgreSQL). MIT.
- @fastify/helmet 13.2.0, with Helmet (security headers on every API response). MIT.
- @fastify/rate-limit 11.2.1 (general request limit, counted in memory), with its dependencies toad-cache, ip-address and @lukeed/ms. MIT.
- argon2 (node-argon2) 0.45.1 by Ranieri Althoff (hashes and checks PINs with Argon2id; we write no hashing code ourselves). MIT. It binds the Argon2 reference C implementation by Daniel Dinu, Dmitry Khovratovich, Jean-Philippe Aumasson and Samuel Neves, which it ships inside the package: CC0 1.0 or Apache-2.0, at our option. Its dependencies: @phc/format 1.0.0, node-gyp-build 4.8.4, node-addon-api 8.9.2, cross-env 10.1.0 (with @epic-web/invariant and cross-spawn). All MIT. The package ships prebuilt binaries for Linux, macOS and Windows; pnpm does not run its install script, and none is needed.
- @fastify/cookie 11.1.3 (reads and writes the session cookie), with its dependencies cookie 2.0.2 and fastify-plugin 6.0.1. MIT.
- Node.js's built-in `node:crypto` (random bytes, HMAC-SHA-256, SHA-256, constant-time compare; from ADR 0014 also HKDF-SHA-256 to derive separate keys from the one server secret, and AES-256-GCM to keep the family code readable by its owner). MIT. We call these functions; we write no cryptography ourselves.
- openid-client 6.9.1 by Filip Skokan ("sign in with Google or Microsoft", ADR 0014: discovery, PKCE, state, nonce and ID token checks; we write none of these checks ourselves). MIT. Its dependencies oauth4webapi 3.8.9 and jose 6.3.1, both by Filip Skokan. MIT.
- Nodemailer 10.6.7 by Andris Reinman (sends the password reset email through the mail service set in SMTP_URL; off when none is set). MIT-0. No dependencies.
- idb 8.0.4 by Jake Archibald (a small promise wrapper around the browser's IndexedDB, for the phone's copy of the log, its outbox and the last rev seen). ISC. No dependencies.
- Workbox 7.4.1 by Google: workbox-core, workbox-precaching and workbox-routing are built into the service worker (`sw.js` and `workbox-*.js` in the build) by vite-plugin-pwa. They keep the app's own files on the phone and answer from them offline. MIT. No other library runs in the browser for offline or install; the page registers the worker with its own code (`apps/web/src/update/`).

Build and test tools
- Vite and @vitejs/plugin-react (dev server and bundler). MIT.
- vite-plugin-pwa 2.0.0 by Anthony Fu and others (writes the service worker at build time). MIT. It brings workbox-build 7.4.1 (Google, MIT), which builds the worker with Rollup and Babel, and workbox-window 7.4.1 (MIT), which this app does not load. Its dependencies debug, tinyglobby and pretty-bytes are MIT. `pnpm.overrides` in the root `package.json` moves workbox-build's glob to 15.0.16, past every known advisory for it and its minimatch (first GHSA-3g3m-2fjr-6pw4 and GHSA-g3hv-75wg-m249, then GHSA-hp5p-9wvv-f553, GHSA-2mvf-44v5-7m6v, GHSA-49wm-jrhm-7jr8, GHSA-p9q2-3w37-w9wr, GHSA-c2rc-mfgr-7g6v and GHSA-ph72-6qx5-m2gq). Remove the override once workbox-build moves on. One low advisory stays open: deepmerge 4.3.1 (GHSA-gcqx-w48m-w2h4, no fixed version exists), used by Rollup's node-resolve plugin inside workbox-build, at build time only, on our own config.
- TypeScript (types). Apache-2.0.
- tsx (runs the API in development). MIT.
- drizzle-kit 0.31.11 (writes SQL migration files from the schema; never connects to a database). MIT. Its old helper pulls in esbuild 0.18, which has a moderate advisory for development servers (GHSA-67mh-4wv8-2f99); `pnpm.overrides` in the root `package.json` moves that one copy to esbuild 0.25.12, the fixed line. Remove the override once drizzle-kit drops the helper.
- @types/pg (type definitions). MIT.
- @types/nodemailer 8.0.2 (type definitions). MIT.
- jose 6.3.1 by Filip Skokan, also as a direct test tool: the API tests sign ID tokens with it for a stand-in sign-in provider on 127.0.0.1 (`apps/api/test/auth/fake-issuer.ts`). MIT.
- Vitest (unit and API tests). MIT.
- jsdom (browser stand-in for unit tests). MIT.
- fake-indexeddb 6.2.6 by Jeremy Scheff (an in-memory IndexedDB for the web app's unit tests, which run in jsdom). Apache-2.0. No dependencies.
- @testing-library/react and @testing-library/dom (test React screens like a user). MIT.
- Playwright Test (@playwright/test) (end-to-end tests). Apache-2.0.
- @axe-core/playwright and axe-core (automatic accessibility scan, in browser tests and in component unit tests). MPL-2.0.
- Lighthouse CI (@lhci/cli, Google Chrome team) and Lighthouse, run in CI only through the GitHub Action treosh/lighthouse-ci-action (speed, accessibility and best-practice budgets for the demo build). Apache-2.0 (Lighthouse CI, Lighthouse); MIT (the action). Not a dependency of the app.
- Build-only packages brought in by other tools, with licenses that are not MIT-style (checked by `pnpm check:licenses`, `scripts/check-licenses.mjs`). None of them ships to phones.
  - lightningcss by Devon Govett (Vite's CSS minifier). MPL-2.0, used unchanged.
  - caniuse-lite (browser support data from caniuse.com, by Alexis Deveria and contributors). CC-BY-4.0.
  - argparse (via js-yaml, in the lint and test tools). Python-2.0.
  - glob, minimatch, lru-cache, path-scurry and @isaacs/nonrecursive-glob-match by Isaac Z. Schlueter. BlueOak-1.0.0 (permissive).
- @types/react, @types/react-dom, @types/node (type definitions). MIT.

Code quality tools
- ESLint and @eslint/js (lint). MIT.
- typescript-eslint (TypeScript lint rules). MIT.
- eslint-plugin-jsx-a11y (accessibility lint rules). MIT.
- eslint-plugin-security (security lint rules). Apache-2.0.
- globals (names of built-in globals for lint). MIT.
- Prettier (code formatting). MIT.
- simple-git-hooks and lint-staged (pre-commit checks). MIT.

Tools run in CI (downloaded, not added to the code)
- gitleaks (secret scan). MIT.
- OSV-Scanner (known-vulnerability scan). Apache-2.0.
- GitHub Actions: actions/checkout, actions/setup-node, actions/upload-artifact (MIT), pnpm/action-setup (MIT), github/codeql-action (MIT).

Container images
- postgres, nginx, node (official Docker images; CI also runs postgres as a throwaway service container). Licenses of the software inside: PostgreSQL License, BSD-2-Clause, MIT.
- caddy 2.10.2 (official Docker image; the HTTPS proxy in the production stack, infra/Caddyfile). Apache-2.0.

Fonts
- Nunito by Vernon Adams and The Nunito Project Authors, the app's one typeface (picked in the design studio, "Oat and sage" preset). The latin variable file (weights 200 to 1000, about 39 KB) from the @fontsource-variable/nunito 5.3.1 package, downloaded with `npm pack`, not a dependency. Copied into `apps/web/src/design/fonts/nunito-latin-wght-normal.woff2` and served from our own server. SIL Open Font License 1.1, full text in `apps/web/src/design/fonts/OFL-nunito.txt`.
- Earlier fonts, removed when the studio look was applied: Atkinson Hyperlegible Next (Braille Institute of America) and Fraunces (Undercase Type and The Fraunces Project Authors), both SIL Open Font License 1.1. They are in the git history if a later pick brings them back.

Images
- Drawings of caregivers and babies (`apps/web/src/components/Illustration.tsx`): flat SVG scenes drawn in code for this repo, in three skin tones. PLACEHOLDER art, not medical diagrams: they do not show correct positions and must not be used to teach one. No third-party art, no AI image generator. Since ADR 0020 most scenes show a sample photo instead, and the drawings are the fallback.
- Picture-sort drawings and the turtle guide (Dec 2026: `crib`, `mat-asleep`, `chest-asleep`, `guide`, in the same file): drawn in code for this repo. The sort in the guided lesson does ask caregivers to tell sleep from tummy time by these drawings (the sort always shows the drawings, even for scenes that have a sample photo, ADR 0020), so the exception above applies only while that lesson is a marked draft: each sort picture goes into the clinical review (threat model 16a) and is replaced by the client's photos. The turtle is a generic stand-in, not the client's character.
- The brand mark (`BrandMark.tsx`): "First lift", a baby on a mat lifting their head, picked by Devin from the design studio's shortlist, then redrawn as one shape and picked by Devin again from three compared options. "Embrace", the other shortlisted mark, is kept beside it, and the first drawing of First lift is in `docs/design/logo-archive/`. All drawn for this repo as SVG shapes in code by Claude for the TeleTummy lab team; other AI models gave written opinions on the options and drew nothing. Not checked against registered trademarks beyond a quick look.
- Icons (`apps/web/src/components/Icon.tsx`, including the `user` icon on the header's round account button, the `plus` and `pencil-simple` icons in the baby sheet, the three alert icons in `apps/web/src/components/Alert.tsx`: info, check-circle, warning-circle, the timer on the Android "Start tummy time" shortcut icon (`apps/web/public/icons/shortcut-timer.svg`), and the step pictures in `apps/web/src/install/InstallIcons.tsx`: export, plus-square, dots-three-vertical, device-mobile, monitor-arrow-up with its arrow turned to point down, compass, check-circle): Phosphor Icons, regular and fill weights, from `@phosphor-icons/core` 2.1.1 (https://github.com/phosphor-icons/core). MIT License, Copyright (c) 2023 Phosphor Icons. Picked by Devin in the design studio. Only the path data of the icons the app uses is copied into `Icon.tsx`, `Alert.tsx` and `InstallIcons.tsx`, with the copyright notice at the top of each of those files and the full MIT text shipped with the app as `apps/web/public/licenses/phosphor-icons-MIT.txt`; no package is added and nothing loads from outside the app.
- Lesson 1a story-card photos (`apps/web/public/media/lessons/what-counts-as-tummy-time/`: `intro-floor`, `remember-crib`, `try-chest`, `finish-close`, named in `content/lessons/what-counts-as-tummy-time.md` with their descriptions in the word list, `photoAlt`): four AI-generated photos made on Dec 30, 2026 with Figma's AI image tool in the project's Figma file, all with the gemini-3.1-flash-image model, on Figma's included AI credits. Figma's AI terms (https://www.figma.com/legal/ai-terms/) leave the rights to the output with the customer. Each baby was checked for a safe position (awake and watched on a mat, or tummy to tummy on a reclined grown-up with her hands on the baby; asleep only on the back in a bare crib). Samples for the client to approve or replace. A soft painted set of the same four scenes exists in the team's design folder; to swap, replace these four files with the same names and update the four descriptions. No real people are shown.
- Baby icons (`apps/web/src/babies/icons.ts`): the "Solid animals" set from With Icons (https://github.com/withevergrow/withicons): bear, bunny, cat, dog, elephant, fish, fox, frog, penguin, snail, squirrel, whale. MIT License, Copyright (c) 2026 with icons contributors. Only the path data of the 12 drawings is copied, with no metadata; the full MIT text ships with the app as `apps/web/public/licenses/withicons-MIT.txt`. No package is added and nothing loads from outside the app. The set waits on Devin's pick; swapping it means changing that one file.
- Sample scene photos (`apps/web/public/media/scenes/`, listed in `apps/web/src/components/scenePhotos.ts`, ADR 0020): nine AI-generated photos (welcome, mat, chest, lap, calm, crib, path, idea, tubes), made on Dec 14 to 15, 2026 (chest remade Dec 30) with Figma's AI image tool in the project's Figma file, using the gemini-3.1-flash-image model (eight) and gpt-image-2.5-flare (lap). `tubes` (lesson 4e) shows a baby with a nasal oxygen cannula during tummy time on a mat, checked against the lesson's safe-position rules and home-oxygen guidance (prongs taped at the cheeks, tube in view and running away from the baby, not around the neck or under the body). Prompted and chosen by Claude for the TeleTummy lab team, after a safe-position check of every baby; samples for the client to approve or replace. Figma's AI terms (https://www.figma.com/legal/ai-terms/) leave the rights to the output with the customer. Prompts and full-size originals are kept outside the repo in the team's design folder (asset manifest). No real people are shown. `chest` was replaced on Dec 30, 2026: the first version showed an adult reclined on a bed with loose bedding, which an independent review flagged against the safe-setup rules; the new one (grandmother reclined in an armchair, awake baby tummy to tummy, her hands on the baby, no bedding) was made the same day with Figma's AI image tool (gemini-3.1-flash-image model) under the same terms, as one of the Lesson 1a story-card samples.
- Photo frame (`apps/web/src/components/PhotoSlot.tsx`): holds no client photo yet; it shows the scene's picture above until the client supplies photos.
- Video: none. Lessons show a marked "video goes here" slot (`videoPlanned` in the lesson file) until the client supplies or approves real video.
- App icons (`apps/web/public/icons/`): a PLACEHOLDER, the First lift mark drawn for this repo as plain SVGs in the design token colors (`icon.svg`, `icon-maskable.svg` for Android and `favicon.svg` for the browser tab), and rendered to PNG by `scripts/render-icons.mjs` with Playwright's Chromium. No third-party art, no fonts. Not the client's logo; replace it when the client supplies one.

Data
- List of common long passwords refused at owner sign-up (`apps/api/src/auth/common-passwords.ts`, ADR 0014): the entries of 15 or more characters from SecLists, `Passwords/Common-Credentials/Pwdb_top-1000000.txt`, by Daniel Miessler, Jason Haddix and contributors (https://github.com/danielmiessler/SecLists). MIT, Copyright (c) 2018 Daniel Miessler. Filtered and lower-cased by `scripts/make-common-passwords.mjs`; the list holds no names, emails or other personal data of ours.

Licenses are as published by each project; confirm before any release.
