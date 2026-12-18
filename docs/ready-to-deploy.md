# Deployment readiness for Naptime Printing Co 0.0.1

**Ready to deploy** under [the adopted checklist](checklists/ready-to-deploy.md). All 19 checks apply to the private CRM. This decision covers application behaviour. GitHub CI, verified publication and live service checks are tracked separately.

## Candidate and evidence

Codex assessed the application for Voytek Michalek on 18 December 2026, Brisbane time. The source revision was `5eb5d80a33b24cffbb8e2dee122b3b6aab949a0a` with a frozen pnpm lockfile. The adopted standard was `b26c3b14c98aa17a2b929d1f211e8d11cbb0440b`. The target runs the API and React CRM together, with PostgreSQL 17 and private S3-compatible storage. The legacy site is excluded from the rollout.

All checks used disposable fixtures. No production passkey or setup token was used. Commands used the pinned mise environment.

- [Access tests](../e2e/access.spec.ts) passed on desktop and mobile Chromium with `CRM_ONLY=1 pnpm exec playwright test e2e/access.spec.ts`. The tests used the isolated test database, a Vite production build and virtual WebAuthn devices. The application showed version 0.0.1, tag unreleased, the candidate commit and the Brisbane equivalent of the build timestamp from `build-info.json`.
- All five [security cases](../tests/security.integration.test.ts) passed with `pnpm exec vitest run tests/security.integration.test.ts` on the isolated database. The API fixture includes regression coverage for the optional storefront.
- [Image checks](../scripts/smoke-api-image.mjs) passed with `API_IMAGE=naptime-api:preflight-5eb5d80 pnpm smoke:api` after building [Dockerfile.api](../Dockerfile.api) with the candidate commit. Fresh PostgreSQL and MinIO instances ran on a disposable network. A clean database had six products and no customers or orders.

### Recheck after container changes

On 18 December 2026, revision `9d918a498545fa6ca9ddf3d26bd05ef68edf57fd` moved both runtimes to Alpine with the pinned Node binary. Application sources, migrations and dependencies were unchanged. The intervening browser test edits locate the Orders link by its accessible name. All six selected order and enquiry cases passed on desktop, mobile and WebKit.

Rebuilt each Dockerfile with the new commit. R02 and R14–R19 were rechecked with `API_IMAGE=naptime-api:preflight-9d918a4 pnpm smoke:api`, `SITE_IMAGE=naptime-site:preflight-9d918a4 pnpm smoke:site` and inspection of the service inputs and entrypoints. Both passed. Local Trivy scans of the two exported images reported zero HIGH or CRITICAL findings. GitHub verifies the final commit separately.

## Results

| ID | Check | Result | Observed evidence |
| --- | --- | --- | --- |
| R01 | Passkey sign-in | Passed | Access tests reached Orders after signing in again with a passkey. |
| R02 | First administrator | Passed | The interrupted setup could be retried. Only one concurrent verification succeeded. A repeat bootstrap returned 409. The image restarted with no token after completion and user removal. Restoring the token did not reopen setup. |
| R03 | Users table | Passed | The second administrator saw the first person's name, email, role and state. |
| R04 | Add user | Passed | Creating the invitation returned a link. The copy button put the same link on the isolated browser clipboard. |
| R05 | Accept invitation | Passed | A second device registered a passkey from the invitation and reached Orders. |
| R06 | Invitation safeguards | Passed | Security tests rejected expired and replaced links. The browser test confirmed that reusing the accepted link failed. |
| R07 | Change role | Passed | Demotion revoked the session. A member could not administer users. |
| R08 | Remove user | Passed | The removed member lost access. The order's activity still identified the original actor. |
| R09 | Protect the last administrator | Passed | Both removal and demotion returned 409. |
| R10 | Recover access | Passed | Confirmed reset removed sessions and passkeys. The replacement invitation worked with a new passkey. |
| R11 | Manage passkeys | Passed | A spare could be added and removed. Removing the last key was refused. |
| R12 | Sign out | Passed | Sign-out returned the browser to sign-in and the orders API returned 401. |
| R13 | Confirm actions | Passed | The tests cancelled user removal and reset after viewing revocation warnings. Both administrators stayed active. Reset and passkey removal required confirmation. |
| R14 | Build identity | Passed | System displayed all four build fields from the local artefact. The authenticated API response matched the metadata baked into the container. |
| R15 | Database setup | Passed | The [entrypoint](../docker/api-start.mjs) applied committed migrations before serving. Current and pending schemas started correctly. An intentionally failed migration exited before serving. |
| R16 | Deployment services | Passed | [Deployment instructions](deployment.md) specify separate services. Only local development and testing use Compose. |
| R17 | Minimal inputs | Passed | [API configuration](../apps/api/src/lib/config.ts) and its consumers use the database URL, auth origin and secret, initial setup token, S3 endpoint, region, bucket and credential pair. No policy tuning is required. |
| R18 | Service examples | Passed | [API runtime inputs](../apps/api/.env.example) cover the combined image. [Local setup](setup.md) uses one ignored root environment file from [.env.local.example](../.env.local.example). The optional [site example](../apps/site/.env.example) contains only its runtime origins and revalidation secret. |
| R19 | Operational logging | Passed | Repeated probes, anonymous denials and missing routes did not add log noise. The fixture secrets were absent. Migration failure emitted a specific error and no startup event. |

Recheck affected rows after changes to implementation, dependencies, migrations or build inputs. The release workflow separately verifies the tagged images before publication.
