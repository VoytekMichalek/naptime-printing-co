# Local validation evidence

Date: 15 November 2026 (Australia/Brisbane). Candidate: initial uncommitted working tree in VoytekMichalek/naptime-printing-co. No source commit, push, release or deployment has been performed. These are focused development results, not complete CI or an R01–R19 assessment.

## Observed passes

| Scope | Command / evidence | Result |
| --- | --- | --- |
| Tooling and services | pinned mise Node 24.22.2 / pnpm 11.1.3, frozen lockfile install; compose.local.yml | Installed; PostgreSQL and source-built local MinIO healthy |
| Migrations and starter content | pnpm db:migrate:deploy; pnpm db:seed | Schema and six approved private drafts present; edits preserved |
| Types and source checks | pnpm typecheck; pnpm lint; pnpm guardrails | Passed; source files under configured caps |
| Production app compilation | pnpm build and affected service rebuilds | Next server rendering and Vite/Express compilation passed; admin chunks split below 320 KB each |
| Core API workflow | pnpm exec vitest run tests/workflow.integration.test.ts | Passed: publication, duplicate submission/conversion, customer reuse, snapshots, approval, draft versions, payments/refunds, multi-item totals and conflicts |
| Access defenses | pnpm exec vitest run tests/security.integration.test.ts --testNamePattern 'superseded\|last admin\|denies' | Three selected cases passed: role/origin protections, last administrator, session revocation, superseded/expired invitations |
| Passkeys in real browser transport | pnpm exec playwright test e2e/access.spec.ts --project=desktop | Passed: concurrent bootstrap completion, invitation acceptance, spare key, last-key protection, logout and fresh sign-in |
| Mobile publication and enquiry | pnpm exec playwright test e2e/public.spec.ts --project=mobile --grep 'published product' | Passed: SSR content/canonical/sitemap, enquiry receipt, published visibility and real missing/unpublished 404s |
| Refresh timing stability | Same mobile publication selection with --repeat-each=10, retries 0 | Ten consecutive passes (26.6 seconds) |
| Maker screens | pnpm exec playwright test e2e/studio.spec.ts --project=desktop and --project=mobile | Passed after field-label correction; customer, two items, file upload, approval, payment and fulfilment persisted; no horizontal page overflow |
| Enquiry notes during conversion | pnpm exec playwright test e2e/enquiries.spec.ts --project=desktop | Passed; notes typed in the dialog are saved atomically with conversion |
| Upload boundaries | pnpm exec vitest run tests/uploads.integration.test.ts | Passed: STL acceptance, five-minute private signed download, stale retry conflict, real streamed 250 MiB+1 rejection, 20 MiB+1 photo rejection |
| Storefront production image | pnpm smoke:site | Passed: runtime-only canonical, SSR, sitemap/robots, 404, revalidation allow/deny, API failure distinct from missing content, readiness 503 on upstream failure, placeholders rejected |
| API production image | pnpm smoke:api | Final local candidate passed fresh/current/pending/failed migrations, preserved user, private-route denial, SPA routes, authenticated build metadata and quiet/redacted logs. |
| YAML and documentation | Python YAML parse; local Markdown target check | Workflows parsed; references checked after adding documentation index/evidence |
| Secret isolation | Candidate text scan against generated local secret values; git ignore checks | No generated local secrets in candidate source; .env and .local/test-env.json ignored; per-service examples included |
| Local handover | Browser inspection and HTTP requests to localhost:3017 | Shop and studio load; API/storage and site dependency readiness return ready |

## Corrections made during verification

An enquiry advisory-lock query initially attempted to deserialize PostgreSQL void; it now executes the lock without reading a result. Explicit label/control associations fix select and hint accessibility. An initial desktop maker run overlapped a security fixture reset and was discarded; the independent serial rerun passed. Production image tests now capture both stdout and stderr, and use a controlled upstream 503 to distinguish a real upstream failure from a dropped fixture socket. The API image generates Prisma after OpenSSL is available and retains its locked migration CLI.

## Deliberately outstanding evidence

Complete GitHub CI, whole-suite coverage, all browser projects (including WebKit), dependency audit and image vulnerability scans await an authorized public-repository push. The full local gate was not run. CI and release retain these checks unchanged; focused local passes do not replace them. The public source repository is currently empty until publication is authorized.

R01–R19 remain Unverified in ready-to-deploy.md. No R2 account, production domain, live deployment, real-owner passkey registration or launch content has been tested. Their supplied inputs and approvals are separate from local fixture evidence. Final product photos/prices/About content and Facebook destination remain pending.

## Final image identities

Both are local, unpublished verification images built from the final application sources:

- API/admin: naptime-api:verification — sha256:1670d45479da89c47f3c86e2c2422794155dfebcbb76b2580a4fee0e8aa2fbba.
- Storefront: naptime-site:verification — sha256:02f4acee9de09ca9d2825f5568448678f4019995e229a78cabbb4810b02fa8d7.

Each final image passed its focused smoke script. Build metadata deliberately identifies an uncommitted/unreleased candidate. GitHub release images will embed the authorized exact source commit and version instead.

## Storefront design revision — 15 November 2026

Owner requested the real Instagram logo, a professional pastel/bubbly design and all six products visible locally. Replaced the drawn text logo with the downloaded profile image; added self-hosted licensed fonts, a photo-led homepage, responsive collection filters and explicit photo-pending states. The guarded local preview importer displayed the six named products in order with quote-only prices. Five now have matching Instagram product photography; the dog bauble remains clearly photo-pending. Original source and size limitations are in asset-provenance.md.

- `pnpm typecheck`, `pnpm guardrails`, `pnpm lint`: passed.
- `pnpm build`: API, portal and storefront production builds passed. Final storefront-only build also passed after the logo blending/favicon refinement.
- `pnpm exec vitest run tests/catalogue-preview.integration.test.ts`: passed. Exercises description validation, publishing without photos, public DTO privacy, adding/removing the last photo, media denial after removal and draft 404s, all against the isolated test database.
- `pnpm exec playwright test e2e/collection.spec.ts --project=desktop --project=mobile`: 2 passed. Six cards in order, filters, photo placeholders, detail routes, social link and no horizontal overflow.
- `pnpm exec playwright test e2e/collection.spec.ts --project=mobile --repeat-each=10`: 10 consecutive passes, no retries, 37.0 seconds. An earlier overlapping runner invocation conflicted with shared report output and was discarded; the recorded run was sequential.
- `pnpm exec playwright test e2e/public.spec.ts --project=mobile --grep 'published product'`: passed, including public enquiry, metadata, sitemap, revalidation and true 404 after unpublishing.
- Read-only local visual smoke: desktop/mobile both passed with the actual six catalogue records, five loaded Instagram product images and locally loaded Fredoka; no development records were reset. Screenshots: `.local/shop-desktop.png`, `.local/shop-mobile.png`, `.local/collection-desktop.png`, `.local/collection-mobile.png`. Desktop and mobile screenshots visually inspected.

No complete local suite, public push, image publication or deployment was performed for this design revision. Earlier container-image smoke evidence applies to the earlier images, not these modified sources. Full GitHub CI and current-image release checks remain outstanding.

Safari/WebKit collection check: not executed successfully on this workstation. The pinned WebKit download completed, but host validation reports missing `libavif16`. No host package changes were made. Safari remains a GitHub CI check; desktop Chromium and Android Chromium focused checks passed locally.

## Three-step introduction refinement — 15 November 2026

Replaced the photo hero with the owner's requested personalised prints/gifts headline and a three-step ordering list on the right. Pink, lilac and mint bubble icons illustrate the steps; the list stacks below the headline on narrow screens. Removed the repeated ordering section below the products. Added a lightweight, decorative pastel confetti SVG background across the public site.

Focused validation: site typecheck, source guardrails and changed-component ESLint passed. The existing read-only desktop/mobile storefront smoke check passed (2/2), preserving all six listings and five real product photos, with no horizontal overflow. Desktop and phone introduction screenshots visually inspected (`.local/intro-desktop.png`, `.local/intro-mobile.png`). This was a presentation change; no database reset or full suite was needed.

## Storefront simplification — 15 November 2026

Removed both thin announcement ribbons, all copy and buttons beside the introduction headline, the extra promotional section, and repeated marketing slogans across the public pages and portal. The six product descriptions now use concise factual wording. Updated local catalogue fields only where they exactly matched the original starter copy, retained a local backup, incremented record versions and recorded audit events; storefront refresh was confirmed. No customer or order records changed. Existing browser selectors were updated for the simpler form and dashboard labels.

Following the owner's further review, removed all background shapes. The final background is plain warm cream, with pastel colour retained in the introduction and step icons.

Focused checks: workspace typecheck, source guardrails and ESLint on changed sources passed. The read-only desktop/mobile Chromium smoke passed (2/2), checking all six products, five loaded product photos, local fonts, no horizontal overflow, product-to-enquiry navigation with the selected product, the renamed personalisation field and the About placeholder. This is copy and presentation work; no additional implementation-mirroring unit tests or full local suite were added. Final screenshots are `.local/intro-desktop.png` and `.local/intro-mobile.png`. Complete CI and current-image release checks remain outstanding.

## Quick social messaging — 15 November 2026

Added a shared quick-message control beside the homepage product heading and moved product-page contact controls above personalisation/turnaround information. Renamed the product copy action to “Copy enquiry message”; it retains the product name and URL. Facebook remains unset while awaiting Nicola Michalek's exact profile/Messenger destination. No account has been guessed, no messaging API connected, and no external message sent.

Focused checks passed: site typecheck, changed-source ESLint, guardrails, and the read-only desktop/mobile Chromium smoke (2/2). The browser checks verify the Instagram destination and the copied enquiry payload using a clipboard test double, plus existing catalogue/navigation/layout assertions. Screenshots `.local/intro-desktop.png` and `.local/message-mobile.png` were visually inspected. The same messaging assertions were added to the maintained isolated collection browser test for subsequent complete CI; that complete gate has not run locally. Device-specific external chat handoff and the eventual Facebook destination still need real-account verification.

## Facebook destination connected — 15 November 2026

Owner supplied Nicola Michalek’s profile at `https://www.facebook.com/nicola.arratoon`. Configured `https://m.me/nicola.arratoon` for the homepage and product-page Facebook buttons, with the supplied profile as a fallback. The live Messenger short link resolved to a specific conversation destination behind the Messenger sign-in screen; no sign-in or message sending was performed.

Site typecheck, changed-source ESLint and focused desktop/mobile Chromium smoke passed (2/2). Checks assert both chat destinations, the Facebook profile fallback and the copied enquiry payload. Desktop and mobile screenshots were inspected with both buttons visible. Signed-in conversation access depends on the visitor's account and Nicola's messaging settings; it was not exercised.

## Private order CRM · 18 December 2026

The active working copy is the personal Naptime workspace. The original folder and its uncommitted source were left intact. The initial validation notes above describe the previous storefront. The current project standard retrieval is recorded in [SOP adoption](sop-adoption.md).

The private app compiled with the pinned toolchain. API and web type checks, focused ESLint checks and source guardrails passed. Local /readyz succeeded, the root redirected to Orders and requests for orders and finances without a session returned 401. The public product and enquiry routes returned 404. First-admin setup closed after registration. Prisma confirmed the database was current after the vinyl and supply order migrations.

The seven selected Vitest cases passed across order-crm.integration, workflow.integration, uploads.integration and finances.integration. Coverage included stale edits, gallery privacy, image validation, approvals, refunds, reversals, concurrent supply order retries and payments in a later month.

The private Playwright harness passed 17 cases with one worker and zero retries. Orders, studio, enquiries, library and finances journeys passed on desktop Chromium, mobile Chromium and iPhone WebKit. The access journey passed with virtual authenticators on both Chromium projects. WebKit used locally unpacked, package-checksum-verified AVIF libraries. These browser and integration tests used a separate PostgreSQL database and MinIO bucket, with synthetic customers and existing catalogue imagery.

An additional responsive layout check passed at widths of 320, 360, 390, 430 and 768 CSS pixels across nine views. Both finance forms fitted at each width without horizontal scrolling. The tracker with the extra vinyl step and both mobile forms were also visually reviewed.

Separately, the personal workspace connected to the private R2 bucket. All 14 original and preview objects across seven records were copied and checked against their sources. The local originals were retained. The signed download and preview checks succeeded and anonymous object access was denied.

The optional old Next.js build failed when its CSS worker could not bind a port. Private verification ran against the compiled Express and Vite application with public catalogue routes disabled. The legacy storefront, full CI, release images and deployment remain outside this verification.

## Financial and operations reporting · 18 December 2026

The shared, API and web builds, web type check, targeted ESLint and guardrails passed. Three focused finance and report integration cases passed. They covered access, data projection, Brisbane date boundaries, leap years, empty intervals, turnaround, on-time denominators, cancellation and signed cash totals compared with the finance ledger.

The selected Playwright journeys for reports, finances, access, library and studio passed on their configured browser projects with zero retries. The finance and reporting run passed six checks. After the layout refinements the access, library, reports and studio run passed eleven, including the report checks again. The report journey checked a negative cash interval in a six-month sample, running net, comparison dates, CSV values and links to purchases and orders. Data for the journeys came from the isolated test database.

The layout sweep used a single signed-in test session and resized eleven views from 320 to 1920 CSS pixels across ten widths. It covered Orders, Customers, Products, both reports, Finances, New order, Users, My account, Documentation and System. The test checked horizontal scrolling, switcher label fit and access controls inside their table. Manual screenshot review also covered customer, order and product details. A preceding version of the sweep repeated sign-in checks on every resize and reached the test rate limit. The revised sweep resizes each loaded page with the rate limit unchanged.

The local /readyz endpoint passed and the unauthenticated report endpoint returned 401. No public deployment, full CI or physical phone test was performed.

## Order entry, printing and Kanban · 18 December 2026

Shared, API and web builds and type checks passed with the pinned toolchain. Targeted ESLint, Prettier, source guardrails and git diff checks passed. A rolled-back migration rehearsal in the isolated database verified printing flags across eight existing and legacy stages, preserved agreed prices and vinyl choices, and enabled vinyl by default for the original First / Last Day Board.

Twenty focused Vitest cases passed across contracts, order-entry, order-crm, production, workflow, finances, board, reports and uploads. The board checks included simultaneous moves, shared priority through a second account, edits in the same column, filtered neighbours and rollback on an invalid destination. An initial ready queue check inherited a card from the preceding case. Each board test now starts with a clean test database.

Thirty Playwright checks passed across enquiries, finances, Kanban, library, order entry, orders, production and studio. The projects used desktop Chromium, mobile Chromium and iPhone WebKit with one worker, zero retries, an isolated PostgreSQL database and test bucket. WebKit used the locally unpacked AVIF libraries. Later checks covered long columns and scrolling during a drag.

The product refresh check passed ten consecutive runs on all three projects with one worker and zero retries. The request barrier held the library refresh until the test verified that the old price was unavailable. Both Kanban checks also passed ten consecutive runs on all three projects under the same settings, including the long-column drag. These repetitions preceded the change to combine pickup and postage jobs in a single ready queue.

```sh
for run in $(seq 1 10); do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/order-entry.spec.ts --grep 'waits for current defaults' --output="test-results/order-refresh-$run" || exit 1
done
for run in $(seq 1 10); do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/kanban.spec.ts --output="test-results/board-timing-$run" || exit 1
done
```

After the queue change, 27 Playwright checks passed across Kanban, Orders, library, production, reports and studio on the same three projects. A further focused check on each project verified the first populated column was aligned on load, the ready queue was reachable, shared priority survived reload and the filter and individual pickup and shipping labels agreed. The phone projects also exercised the Next column button.

For local use, migrations 202612180004 and 202612180005 applied to the development database on loopback port 55437. Prisma reported the schema current. The rebuilt private CRM returned ready on port 3017, served the Kanban route and required authentication for a board move. These are local checks. Complete CI, image gates and release verification remain with GitHub.

## Active Kanban stages · 18 December 2026

The five active stages now share a desktop row. This supersedes the earlier checks of sideways navigation. The web build and type check, targeted ESLint and Prettier, source guardrails and git diff checks passed. Layout checks at 320, 600, 768, 1024, 1170 and 1440 CSS pixels found no horizontal overflow. At 1024, 1170 and 1440 the columns stayed in one row.

The first mobile handover test checked for the filter button before Orders finished loading. It now waits for the seeded row before opening filters. The corrected journey checks that switching from a filtered list shows active orders, the board excludes both closed stages and completing the last active order leaves its record accessible in All orders.

After the mobile test correction, both drag journeys and the active-stage handover journey passed ten consecutive rounds on desktop Chromium, Pixel 7 Chromium and iPhone 13 WebKit. Each round ran nine checks with one worker and zero retries. This verification preceded the addition of estimated print times.

```sh
for run in $(seq 1 10); do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/kanban.spec.ts e2e/orders.spec.ts --grep 'Kanban keeps|dragging down' --output="test-results/active-queues-$run" || exit 1
done
```

## Print estimates and partial progress · 18 December 2026

Migration 202612180006 applied to the isolated test database and to the local development database on port 55437. Prisma reported all eight migrations current in development. The private server on port 3017 returned ready and served the same versioned JavaScript asset as the web build. The shared, API and web builds and type checks passed, along with targeted ESLint, Prettier, guardrails and git diff checks.

The selected Vitest run passed 23 tests across ten files on the isolated database and test storage. It checked live estimates, missing and zero times, full and partial quantities, progress corrections, invalid values, version conflicts, smaller redesigns, cancellation, handover and consistent totals across the API.

```sh
mise exec -- pnpm exec vitest run tests/order-entry.integration.test.ts tests/order-crm.integration.test.ts tests/production.integration.test.ts tests/workflow.integration.test.ts tests/finances.integration.test.ts tests/contracts.test.ts tests/board.integration.test.ts tests/reports.integration.test.ts tests/uploads.integration.test.ts tests/print-pipeline.integration.test.ts
```

All 42 selected Playwright checks passed with one worker and zero retries on desktop Chromium, Pixel 7 Chromium and iPhone 13 WebKit. The browser journey verified that five pieces at 75 minutes started at 6h 15m. Two completed pieces and two half-printed pieces left 2h 30m after reload. The two lines stayed individually editable until handover. The final run also repeated the active-board width checks with the print total visible.

```sh
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/print-pipeline.spec.ts e2e/order-entry.spec.ts e2e/production.spec.ts e2e/studio.spec.ts e2e/kanban.spec.ts e2e/orders.spec.ts e2e/reports.spec.ts e2e/library.spec.ts e2e/enquiries.spec.ts --output=test-results/print-regression
```

The temporary local preview runs as the user service naptime-crm-preview.service on 127.0.0.1:3017. Eleven labelled synthetic orders and seven sample products were added only in development. These records affect local order counts, balances, reports and printing estimates. No demo payments or files were created. No full local CI or deployment was run.

## Completed orders · 20 December 2026

The shared, API and web builds, workspace type checks, targeted ESLint and Prettier checks, guardrails and deployment script tests passed. The frozen install accepted the v0.2.0 manifests. Ten integration cases passed against the isolated database and test bucket, including the handover date in the list response and its removal when a handover is reversed.

The two modified Kanban journeys passed ten consecutive rounds on desktop Chromium, Pixel 7 Chromium and iPhone 13 WebKit with one worker and zero retries. All 60 checks passed. They covered drag priority, the five active stages, handover from the board, order counts and balances, and access to Completed from the studio menu. The phone checks used the local browser cache with the unpacked WebKit AVIF library.

An earlier combined browser command was interrupted. Separate focused runs on the final web build passed all six Completed checks and nine Orders checks with the same projects, worker count and retry settings. They covered shipping, editing tracking, taking payment, correcting a handover, the guide, legacy records, filters and pagination, saved notes and photos, stage sorting and the shared ready queue.

```sh
mise exec -- pnpm exec vitest run tests/order-crm.integration.test.ts tests/board.integration.test.ts tests/finances.integration.test.ts tests/reports.integration.test.ts
for run in $(seq 1 10); do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/kanban.spec.ts e2e/orders.spec.ts --grep 'Kanban keeps' --output="test-results/completed-timing-$run" || exit 1
done
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/completed.spec.ts --output=test-results/completed-page
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/orders.spec.ts --grep 'Orders lists|one ready queue|new customer' --output=test-results/completed-regression
```

## Kanban page scrolling and product previews · 20 December 2026

The long-column check reproduced the nested scrolling on the previous build. After an interrupted preliminary run, both Kanban journeys passed ten consecutive rounds on the combined build. All 60 checks passed with one worker and zero retries across desktop Chromium, Pixel 7 Chromium and iPhone 13 WebKit. The nine product library and active board checks passed on the same projects using the isolated database and test bucket. The photo checks used 300 × 600 and 600 × 300 uploads and verified centring, frame proportions and desktop hover behaviour.

```sh
for run in $(seq 1 10); do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/kanban.spec.ts --output="test-results/scroll-final-$run" || exit 1
done
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/library.spec.ts e2e/orders.spec.ts --grep "product cards|product history|Kanban keeps active" --output=test-results/scroll-photo-library-final
```

The shared, API and web builds, web and focused browser test type checks, targeted lint and formatting checks, guardrails and Git diff checks passed. A separate layout check with 15 sample orders found no column overflow at widths from 320 to 1580 CSS pixels. Wheel, touch and upward drag checks moved the page while column scroll offsets stayed at zero.

## Order navigation and home-screen installation · 20 December 2026

The web build, web and focused test type checks, targeted ESLint and Prettier, guardrails and Git diff checks passed. Desktop Chromium, Pixel 7 Chromium and iPhone 13 WebKit ran with one worker, zero retries and the isolated CRM test services. The return links, order jumps and Kanban journey passed ten consecutive rounds (60 checks). All 12 additional checks passed for home-screen installation, notes and photos, and Completed handovers. Separate layout checks covered widths from 320 to 1440 CSS pixels.

```sh
for run in $(seq 1 10); do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/order-navigation.spec.ts e2e/kanban.spec.ts --grep "order navigation stays|Kanban keeps dragged" --output="test-results/order-nav-final-$run" || exit 1
done
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/home-screen.spec.ts e2e/orders.spec.ts e2e/completed.spec.ts --grep 'home-screen app|mobile menu explains|new customer, notes|shipping moves an order' --output=test-results/home-screen-final
```

Chromium reported no manifest or installability errors in a fresh profile on localhost. The parsed start URL led to Orders in standalone mode. The tests checked unauthenticated and signed-in launches, all four PNG sizes, browser instructions and a simulated install prompt. Installation on physical devices remains unverified.

## v0.3.0 candidate · 20 December 2026

The form test reproduced the sticky Save order footer on the prior build. Earlier exploratory runs included an interrupted regression run and a WebKit launch without the required AVIF library. Final runs used the project’s local Playwright browser cache with the unpacked WebKit library, one worker, zero retries, the isolated PostgreSQL database and the test storage bucket.

On the final web build, both Kanban journeys and the long-order navigation journey passed ten consecutive rounds on desktop Chromium, Pixel 7 Chromium and iPhone 13 WebKit (90 checks). The 45 additional checks passed on the same projects. They covered the desktop list, phone board, visible amounts, Ready fulfilment methods, handover corrections, Brisbane date boundaries, matching balances and print breakdowns, order entry, photos, product previews and home-screen behaviour.

```sh
for round in $(seq 1 10); do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/kanban.spec.ts e2e/order-navigation.spec.ts --output="test-results/v030-candidate-$round" || exit 1
done
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/orders.spec.ts e2e/completed.spec.ts e2e/print-pipeline.spec.ts e2e/order-entry.spec.ts e2e/enquiries.spec.ts e2e/home-screen.spec.ts e2e/library.spec.ts --output=test-results/v030-selected
```

The frozen install, shared and web builds, web and API type checks, selected browser test type checks, targeted lint and formatting checks, guardrails, release notes and Git diff checks passed. A separate layout check with eleven sample orders at nine widths from 320 to 1580 CSS pixels found no horizontal overflow. The Ready label check confirmed the existing board API value remains valid. GitHub runs the complete CI and image checks.

## v0.4.0 candidate · 20 December 2026

The focused run used the pinned tools, the isolated PostgreSQL database and test bucket. The shared, API and web builds, their type checks, selected Playwright type checks, targeted ESLint and Prettier checks, source guardrails and release notes extraction passed. The additive postage migration applied to the test and local preview databases.

All 13 focused integration checks passed. They covered version conflicts, invalid expenses, changing the payment date, concurrent saves, free postage, switching to pickup, removing and restoring a cost, and reconciling orders with both cash views.

The initial browser checks exposed a customer link selector mismatch, touch retargeting near buttons and a five-pixel scroll shift in WebKit. A desktop trace also showed that the test could sample the board while its layout was changing. The swipe now checks the contact point, history navigation fades without moving vertically, and the test waits for the sorted board, fonts and entrance animation before measuring. The scroll tolerance and full-card visibility checks are unchanged. A longer exploratory browser run was interrupted and the remaining checks were split into smaller invocations.

After those fixes the six navigation and board journeys passed ten consecutive times on desktop Chromium, Pixel 7 Chromium and iPhone 13 WebKit with one worker and no retries (180 checks). Mobile Chromium used CDP touch events. WebKit used synthetic touch events. Native gestures on physical phones remain unverified.

```sh
mise exec -- pnpm exec vitest run tests/postage.integration.test.ts tests/finances.integration.test.ts tests/board.integration.test.ts tests/reports.integration.test.ts tests/order-crm.integration.test.ts
for round in $(seq 1 10); do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/swipe.spec.ts e2e/kanban.spec.ts e2e/order-navigation.spec.ts e2e/orders.spec.ts --grep 'swipe|Kanban keeps dragged|dragging down|order navigation stays|one ready queue' --max-failures=1 --output="test-results/studio-motion-$round" || exit 1
done
```

The remaining 33 checks passed on the same three projects. They covered automatic due dates and manual priority, booked and corrected postage linked from both finance screens, reduced motion, order entry, reporting, completion and the responsive order views. All browser runs used the existing local browser cache with the WebKit AVIF library. The full suites and image scans run in GitHub.

```sh
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/board-dates.spec.ts e2e/postage.spec.ts e2e/motion.spec.ts --max-failures=1 --output=test-results/postage-final
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/reports.spec.ts e2e/finances.spec.ts e2e/studio.spec.ts --max-failures=1 --output=test-results/postage-finance-final
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/orders.spec.ts e2e/completed.spec.ts --grep-invert 'one ready queue' --max-failures=1 --output=test-results/postage-orders-final
```

## Order filters and Completed board · 20 December 2026

The shared and web builds, shared, web, API and selected browser test type checks, targeted ESLint and Prettier, guardrails and Git diff checks passed. All 11 selected Vitest checks passed against the isolated test services. Order stage labels changed without altering the values used by the API.

The focused Playwright runs covered 48 distinct checks on desktop Chromium, Pixel 7 Chromium and iPhone 13 WebKit with one worker and zero retries. They verified the quick buttons, search focus and dismissal, stage selection, scoped balances and print estimates, payment and handover filters, completion dates, mobile Kanban, desktop List, reports, enquiries and navigation. The Completed coverage ran again with fixed Brisbane dates and payment assertions. The browser and integration groups ran separately.

```sh
mise exec -- pnpm exec vitest run tests/contracts.test.ts tests/board.integration.test.ts tests/order-crm.integration.test.ts
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/board-dates.spec.ts e2e/completed.spec.ts --max-failures=1 --output=test-results/order-filters-base
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/orders.spec.ts --max-failures=1 --output=test-results/order-filters-orders
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/kanban.spec.ts e2e/swipe.spec.ts --max-failures=1 --output=test-results/order-filters-gesture
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/completed.spec.ts e2e/print-pipeline.spec.ts --max-failures=1 --output=test-results/filter-amounts
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/reports.spec.ts e2e/enquiries.spec.ts e2e/motion.spec.ts --max-failures=1 --output=test-results/filter-elsewhere
```

An early timing sequence was interrupted by process termination. Another surfaced a WebKit test race. The trace showed the manual sort URL before the first card changed from NP-00001 to NP-00007. The long-column test now verifies both ends of the manual order before centring the first card. The existing viewport, page scroll and saved order assertions remain in place. After a further interrupted run, a single temporary local job completed the following sequence. All ten consecutive rounds passed with 18 checks per round on the same three profiles, one worker and zero retries. Full CI and image validation remain on GitHub.

```sh
for round in {1..10}; do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/kanban.spec.ts e2e/swipe.spec.ts e2e/orders.spec.ts e2e/motion.spec.ts --grep 'Kanban keeps|dragging down|swipe returns|one ready queue|transitions follow' --max-failures=1 --output="test-results/filters-proof-$round" || exit 1
done
```

## Reports, settled handovers and order photos · 24 December 2026

The selected Vitest group passed 20 checks in eight files on the disposable database and private test storage. Cases include an unpaid handover, settlement outside the reporting period, signed corrections, sale and shipping costs, excluding approved drafts from product galleries, and moving photo versions together without changing the order’s approval or handover. A stale order, foreign item or photo, or duplicate group cannot partially update a batch.

```sh
mise exec -- pnpm exec vitest run tests/contracts.test.ts tests/production.integration.test.ts tests/order-crm.integration.test.ts tests/reports.integration.test.ts tests/finances.integration.test.ts tests/postage.integration.test.ts tests/board.integration.test.ts tests/photo-links.integration.test.ts
```

The default local WebKit installation could not load libavif.so.16. The project’s cached browser directory with that library supplied the desktop Chromium, Pixel 7 Chromium and iPhone 13 WebKit profiles. All browser groups used one worker and zero retries, separate from Vitest. The following order and navigation checks passed 24 cases.

```sh
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/print-pipeline.spec.ts e2e/enquiries.spec.ts e2e/order-navigation.spec.ts e2e/orders.spec.ts e2e/board-dates.spec.ts --grep-invert 'Kanban keeps' --max-failures=2
```

The priority, long-column scrolling and unpaid pickup journeys passed ten consecutive rounds on the same board build, 90 checks total. The shell terminated after the seventh successful round. Rounds 8 through 10 continued without changes to the tested build or retries.

```sh
for round in {1..10}; do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/kanban.spec.ts e2e/orders.spec.ts --grep 'Kanban keeps|dragging down' --max-failures=1 --output="test-results/payments-proof-$round" || exit 1
done
```

A larger combined browser session exhausted the server’s existing per-IP access quota after 31 passes. Its WebKit trace showed GET /api/access/me returning HTTP 429 before the postage page could load. The payment and photo journeys now use in-app navigation to switch records and lists, retaining targeted reloads. The focused groups run separately on fresh test servers. The limits, timeouts, browser profiles and retry settings are unchanged.

All 15 finance, report and postage checks then passed. They exercise the cash ledger, daily subtotals, older activity search, postage corrections, date-scoped links, comparisons, chart and table selection, CSV and settling a historical pickup from Reports.

```sh
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/reports.spec.ts e2e/finances.spec.ts e2e/postage.spec.ts --output=test-results/cash-and-operations --max-failures=1
```

The separate settlement and product group passed all 21 checks. It covered the unpaid and settled screens, reversal and re-payment, choice of target for each new photo, batch assignment, re-filing an old shared photo from its gallery, existing approval, and exclusion of designs from Products.

```sh
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/photo-links.spec.ts e2e/completed.spec.ts e2e/production.spec.ts e2e/studio.spec.ts e2e/library.spec.ts --output=test-results/settlement-and-gallery --max-failures=1
```

Shared, API and web builds, focused TypeScript checks including the selected tests, ESLint, Prettier, guardrails and Git diff checks passed. A separate local sample database and storage bucket supplied 198 synthetic orders and 87 purchases including postage. Preview checks covered 320, 390, 768, 1024, 1280 and 1440 pixel widths, the payment form and the link from a shared product photo to its order. Full CI and image gates remain on GitHub.

### Upfront purchases and Transactions · 24 December 2026

All 10 selected contract and API checks passed. They covered purchases with missing payment dates, cancellation, postage and reversals in a later reporting period. All 21 desktop Chromium, mobile Chromium and WebKit checks passed without retries. These included opening a saved Finances link with its filters, adding and reinstating a purchase, comparing cash totals with the CSV and settling a handed-over order.

```sh
mise exec -- pnpm exec vitest run tests/finances.integration.test.ts tests/postage.integration.test.ts tests/reports.integration.test.ts tests/contracts.test.ts
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/reports.spec.ts e2e/finances.spec.ts e2e/postage.spec.ts e2e/completed.spec.ts --output=test-results/cash-and-operations --max-failures=1
```

Both reports and Transactions fit the same six preview widths. Two sample purchases without payment dates added $118.50 to expenses on their order dates. Customer balances remained $506. Shared, API and web builds, focused type checks, lint, formatting, guardrails and Git diff checks passed.

### v0.5.0 candidate · 24 December 2026

The [first CI run](https://github.com/VoytekMichalek/naptime-printing-co/actions/runs/51494611180) stopped at the dependency audit for [GHSA-q747-mqgr-4gh7](https://github.com/advisories/GHSA-q747-mqgr-4gh7). Both workspace consumers now pin Better Auth and its passkey package to 1.7.31. The minimum release age and audit thresholds are unchanged. The frozen install, dependency audit, API and web builds, web type check and guardrails passed. Nine focused API checks and both Chromium passkey journeys passed on disposable services, covering initial setup, invitation, adding a spare key, protecting the last key and sign-in.

```sh
mise exec -- pnpm audit --audit-level high
mise exec -- pnpm exec vitest run tests/security.integration.test.ts tests/order-crm.integration.test.ts
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/access.spec.ts --output=test-results/release-passkeys --max-failures=1
```

The [next run](https://github.com/VoytekMichalek/naptime-printing-co/actions/runs/51495509406) passed the audit and 34 Vitest cases but failed on an unhandled Prisma rejection. The catalogue preview test disconnected while the final background refresh was recording its result. The two integration files that trigger refreshes now observe the original calls and wait for their promises before disconnecting. Production behaviour, timeouts and assertions are unchanged.

All 20 checks passed over ten consecutive rounds with the existing serial Vitest configuration and zero retries. Focused TypeScript, ESLint, Prettier, guardrails and diff checks passed.

```sh
for round in {1..10}; do
  mise exec -- pnpm exec vitest run --retry=0 tests/catalogue-preview.integration.test.ts tests/workflow.integration.test.ts || exit 1
done
```

The [following run](https://github.com/VoytekMichalek/naptime-printing-co/actions/runs/51496432080) passed the API suite and caught a missing transition on the desktop order History tab. The new photo controls had separated the tabs from their content. Moving the section class to the controls row restored the existing animation selector and kept the small-screen spacing scoped to the tabs.

The unchanged transition test passed ten consecutive rounds on desktop Chromium, mobile Chromium and WebKit with one worker and zero retries. All three photo journeys passed on the same build. Web type checks, lint, formatting, guardrails and diff checks passed.

```sh
for round in {1..10}; do
  CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/motion.spec.ts --output="test-results/order-tabs-$round" --max-failures=1 || exit 1
done
CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 --reporter=list e2e/photo-links.spec.ts --output=test-results/release-photos --max-failures=1
```
