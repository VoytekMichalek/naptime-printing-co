# Testing and evidence

Use pinned mise/pnpm. Complete CI runs on GitHub-hosted Ubuntu for this public personal repository; do not send untrusted code to an office runner. Full local execution needs an explicit human request. No complete CI result exists until the final candidate is pushed with authorization.

## Focused commands

Catalogue preview and workflow integration tests run the real publication refresh in the background. Their teardown waits for each refresh before closing Prisma. Use `disconnectAfterPublication()` from `tests/publication-teardown.ts` in integration files that trigger a refresh. The browser publication checks still use the real site and API.

pnpm typecheck and pnpm guardrails do not require test data. Start local storage with pnpm services:up. Then node scripts/test-services.mjs starts a separate disposable PostgreSQL container on an automatically allocated loopback port, database naptime_test, and creates ignored mode-0600 .local/test-env.json. It never targets the development database on 55437. Tests refuse a different database name. Stop this disposable container with node scripts/test-services.mjs stop.

Select relevant files or test names, for example pnpm exec vitest run tests/workflow.integration.test.ts. Build the apps before browser checks, then select a journey: pnpm exec playwright test e2e/access.spec.ts --project=desktop. The production-built site and compiled admin run behind an isolated same-origin test proxy at localhost:3019. Test data and sessions are disposable. Test storage uses its own bucket, never production R2.

For the private CRM, build the shared, API and web workspaces, then run CRM_ONLY=1 mise exec -- pnpm exec playwright test e2e/orders.spec.ts e2e/studio.spec.ts e2e/access.spec.ts e2e/enquiries.spec.ts e2e/library.spec.ts e2e/finances.spec.ts e2e/reports.spec.ts. This serves the compiled app directly on localhost:3019 with public APIs disabled. The previous combined test harness remains available for the original catalogue journeys.

Run mise exec -- pnpm exec vitest run tests/finances.integration.test.ts tests/reports.integration.test.ts separately to check refunds, payment and refund reversals, legacy order dates, payment dates, concurrent submissions, conflicts and cancellation against the isolated test database.

The report journeys check current payment and production lists alongside older date ranges, comparison periods, the chart and table, supplier and ledger links, CSV and empty states. A later settlement updates the completion count for the original pickup period and leaves the cash in the payment period. Transaction checks cover old Finances links, upfront purchases, cancellations and reinstatement, signed daily subtotals, searching across older activity, clearing search after a save and showing older dates.

The postage integration tests use the same isolated database. They check staff access, invalid amounts and dates, pickup restrictions, concurrent edits, the separate customer charge and reconciliation across Transactions and Reports. The postage browser test covers entry after shipping, editing, navigating from Transactions, removal and history.

## Coverage ownership

Shared money/schema contracts use Vitest. Real API/PostgreSQL/S3 workflow tests cover transactional conversion, customer reuse, snapshots, conflicts, approvals, payment history and private files. Security tests own direct permission/origin/invitation defenses. Playwright owns passkey WebAuthn, forms, navigation, publication/revalidation and responsive rendering, with desktop Chromium, mobile Chromium and mobile WebKit projects. WebAuthn uses Chromium's virtual authenticator; the same business journeys run on WebKit with real signed test sessions.

The order-entry and production integration tests cover source reuse, studio defaults, explicit overrides, per-line printing, made counts, production resets and handover. The order-entry browser checks cover selecting and creating products, a delayed library refresh after editing defaults, and deposits from Overview. The Orders journey checks visible line items on each layout and both Stage sort directions at desktop width. Studio and production journeys cover printing first or cutting first, including a partial print across reload.

The print-pipeline integration tests check whole and fractional progress, version conflicts, invalid quantities, a smaller redesign, cancellations, made counts and the shared print time in Orders and Reports. The browser journey sets a product time on an existing order, checks the queue across filters, saves partial progress for a batch and a single piece, reloads, then completes the order and checks the remaining time.

The board integration tests cover shared priorities, filtered neighbours, concurrent moves, invalid targets and rollback, approval, printing and handover. The Kanban browser journeys verify priority after reload, mouse and touch interaction, keyboard moves, stage confirmation, search and navigation between views. The long-column test checks that every card fits in its column and dragging to the screen edge scrolls the page to the last order. Mobile Chromium exercises touch dragging and iPhone WebKit covers the tap controls. The Orders journey also checks that ready pickup and postage jobs share a priority queue and filter while work still awaiting vinyl stays separate.

The Kanban tests check default navigation, always-visible estimates and balances, compact cards without visible identifiers, and dropping onto a shorter card. Phone tests check that an explicit list URL and the order totals cannot open a table. A fixed Brisbane date checks both ends of Next 7 days, the Outstanding drill-down, the matching print breakdown and resetting via In progress and Order list.

The board dates journey checks due date order, creation time and order number tie breaks, undated jobs, manual priorities and moving a job across stages. The motion checks cover route and tab animations, reduced motion and retaining a search during sorting. The swipe checks cover touch cancellation, vertical scrolling, forms, direct links and returning to a filtered board at the same scroll position. Mobile Chromium uses CDP touch input. WebKit receives synthetic touch events. Physical iOS and Android gestures remain a device check.

The product library browser tests upload portrait and landscape photos to isolated storage. They check the preview dimensions, centring and fit on product cards, the square gallery preview and desktop hover behaviour.

The photo-link integration test checks stale versions, ownership of assets and items, duplicate version groups, atomic changes and preservation of approval and handover. Browser checks cover per-photo and batch choices, deliberate Whole order sharing, changing links on completed jobs through the product gallery, and exclusion of approved drafts from product photos. Run `mise exec -- pnpm exec vitest run tests/photo-links.integration.test.ts tests/production.integration.test.ts` before `CRM_ONLY=1 mise exec -- pnpm exec playwright test --retries=0 e2e/photo-links.spec.ts e2e/production.spec.ts e2e/library.spec.ts e2e/studio.spec.ts`.

The order navigation test checks the single sticky Orders link, progress and notes jumps, and direct return to Kanban. On long edit and creation forms it verifies that Save order is out of view at the top and fully visible at the end. The home-screen tests load the compiled manifest and icons while signed out, verify the Orders launch with and without a session, and exercise installation instructions and a simulated native prompt. Browser emulation cannot confirm placement of the icon by the phone operating system.

The active board layout check covers widths from 320 to 1440 CSS pixels. It checks that the board fits without horizontal scrolling and all five stages share a row on desktop. The handover journey verifies that a cancellation filter cannot hide active work when switching views, pickups leave the Orders list and its totals, and cancellations remain in List.

The order CRM integration test checks that handover dates appear in the summaries and clear on reversal. The Completed browser tests exercise a partly paid shipment, automatic completion after settlement, reversal of payment, returning to the ready queue, legacy records, date ordering within each handover lane, desktop pagination and payment and fulfilment filters. The board date test covers the stage shortcuts, synchronisation with the production picker and expandable search. Run the related journeys with `CRM_ONLY=1 mise exec -- pnpm exec playwright test e2e/board-dates.spec.ts e2e/completed.spec.ts e2e/orders.spec.ts e2e/kanban.spec.ts --retries=0`.

The integration group and browser group each serialize their shared global bootstrap fixture. They run in separate stages, never concurrently against the same database. This is deliberate isolation of the first-admin singleton and shared catalogue cache. No retry hides failures. The publishing timing journey requires ten consecutive passes. Test scripts poll observable readiness instead of arbitrary browser sleeps. A future increase in workers must isolate databases/buckets/global setup first.

Production image smoke scripts create their own temporary containers, private network, PostgreSQL and MinIO, use ephemeral fixture secrets and clean up in finally. API checks cover fresh/current/pending/failed migrations, preserved data, protected routes, SPA deep links, build identity and logs. Pending migration uses a mounted additive fixture on the actual candidate image; failed state is deliberate. Storefront checks own SSR/canonicals/404s/revalidation/upstream failure with a controlled API fixture. They do not replace cross-service browser coverage.

## Full GitHub gate

ci:validate and ci:release retain guardrails, lint, typecheck, dependency audit, coverage-enabled Vitest, builds, all browser projects, timing repetitions and both image smoke checks. CI additionally scans both images for HIGH/CRITICAL vulnerabilities. Release requires the successful complete CI run for the exact final commit, fresh dependency checks and candidate-image smoke/security gates. Earlier commits or partial runs do not qualify.

See docs/validation-evidence.md for observed local results and outstanding evidence. Readiness remains a separate R01–R19 assessment.
