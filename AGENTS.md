# Naptime Printing Co

Read docs/sop-adoption.md and the adopted standards before changes. At the start of a new SOP task retrieve current main once with the installed Codename retrieval helper, record revision/time, and keep that snapshot fixed. Preserve the adopted baseline and approved exceptions; do not silently migrate unrelated behavior.

Use mise + pinned pnpm. Install with pnpm install --frozen-lockfile. Services use compose.local.yml. This repository is independent of other projects. Do not use host/global npm, node, npx or yarn.

Use focused typechecks and selected tests locally. Full suites, ci:validate and ci:release run in GitHub unless a human explicitly requests full local execution. Preserve desktop/mobile coverage, isolated databases/storage, no-retry timing verification and image gates. Commit/push/release/deployment require authorization. Never infer it from implementation.

Keep API modules under apps/api/src/modules; persistence/auth/storage belong to the API. Use shared Zod schemas. Keep individual source files under 450 lines and 600 KB. Do not add a production Compose file, public order files or checkout. Credentials, test sessions, .env and real customer data must never be committed. Maintain user guides and docs/architecture.md when behavior changes.

The owner authorised automatic Dokploy deployment of the private CRM after verified GitHub releases. Keep ordinary pushes and pull requests CI-only. Preserve the exact-commit, image and live readiness checks in the release workflow. See docs/deployment.md for recovery.
