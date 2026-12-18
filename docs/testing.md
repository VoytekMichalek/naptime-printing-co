# Testing and evidence

Use pinned mise/pnpm. Complete CI runs on GitHub-hosted Ubuntu for this public personal repository; do not send untrusted code to an office runner. Full local execution needs an explicit human request. No complete CI result exists until the final candidate is pushed with authorization.

## Focused commands

pnpm typecheck and pnpm guardrails do not require test data. Start local storage with pnpm services:up. Then node scripts/test-services.mjs starts a separate disposable PostgreSQL container on an automatically allocated loopback port, database naptime_test, and creates ignored mode-0600 .local/test-env.json. It never targets the development database on 55437. Tests refuse a different database name. Stop this disposable container with node scripts/test-services.mjs stop.

Select relevant files or test names, for example pnpm exec vitest run tests/workflow.integration.test.ts. Build the apps before browser checks, then select a journey: pnpm exec playwright test e2e/access.spec.ts --project=desktop. The production-built site and compiled admin run behind an isolated same-origin test proxy at localhost:3019. Test data and sessions are disposable. Test storage uses its own bucket, never production R2.

For the private CRM, build the shared, API and web workspaces, then run CRM_ONLY=1 mise exec -- pnpm exec playwright test e2e/orders.spec.ts e2e/studio.spec.ts e2e/access.spec.ts e2e/enquiries.spec.ts e2e/library.spec.ts e2e/finances.spec.ts e2e/reports.spec.ts. This serves the compiled app directly on localhost:3019 with public APIs disabled. The previous combined test harness remains available for the original catalogue journeys.

Run mise exec -- pnpm exec vitest run tests/finances.integration.test.ts tests/reports.integration.test.ts separately to check refunds, corrections, payment dates, concurrent submissions, conflicts and cancellation against the isolated test database.

## Coverage ownership

Shared money/schema contracts use Vitest. Real API/PostgreSQL/S3 workflow tests cover transactional conversion, customer reuse, snapshots, conflicts, approvals, payment history and private files. Security tests own direct permission/origin/invitation defenses. Playwright owns passkey WebAuthn, forms, navigation, publication/revalidation and responsive rendering, with desktop Chromium, mobile Chromium and mobile WebKit projects. WebAuthn uses Chromium's virtual authenticator; the same business journeys run on WebKit with real signed test sessions.

The integration group and browser group each serialize their shared global bootstrap fixture. They run in separate stages, never concurrently against the same database. This is deliberate isolation of the first-admin singleton and shared catalogue cache. No retry hides failures. The publishing timing journey requires ten consecutive passes. Test scripts poll observable readiness instead of arbitrary browser sleeps. A future increase in workers must isolate databases/buckets/global setup first.

Production image smoke scripts create their own temporary containers, private network, PostgreSQL and MinIO, use ephemeral fixture secrets and clean up in finally. API checks cover fresh/current/pending/failed migrations, preserved data, protected routes, SPA deep links, build identity and logs. Pending migration uses a mounted additive fixture on the actual candidate image; failed state is deliberate. Storefront checks own SSR/canonicals/404s/revalidation/upstream failure with a controlled API fixture. They do not replace cross-service browser coverage.

## Full GitHub gate

ci:validate and ci:release retain guardrails, lint, typecheck, dependency audit, coverage-enabled Vitest, builds, all browser projects, timing repetitions and both image smoke checks. CI additionally scans both images for HIGH/CRITICAL vulnerabilities. Release requires the successful complete CI run for the exact final commit, fresh dependency checks and candidate-image smoke/security gates. Earlier commits or partial runs do not qualify.

See docs/validation-evidence.md for observed local results and outstanding evidence. Readiness remains a separate R01–R19 assessment.
