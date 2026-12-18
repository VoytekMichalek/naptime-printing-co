# Manual deployment with Dokploy

The CRM needs one API image, PostgreSQL and a private object store. The original site image is unnecessary. Review readiness before launch and deploy only an authorised release.

## Cloudflare R2

Use the personal Cloudflare account. [Create a private bucket](https://developers.cloudflare.com/r2/buckets/create-buckets/) named naptime-printing-co-orders. Leave public access and custom domains disabled. Use [R2 credentials](https://developers.cloudflare.com/r2/api/tokens/) with Object Read & Write scoped to this bucket alone.

Set S3_BUCKET to the bucket name, S3_REGION to auto and S3_ENDPOINT to https://<account-id>.r2.cloudflarestorage.com. Store S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY only in the API runtime secret store. Do not give the application a bucket administrator token. Verify readiness, then test a disposable image through an authenticated order, including preview and original download. Keep database and object backups together and test a restore. If carrying existing uploads across, copy originals and previews with unchanged object keys before switching the database to the new store.

## Service

Use the released ghcr.io/voytekmichalek/naptime-printing-co-api:vX.Y.Z image on internal port 4017. Set the runtime inputs in apps/api/.env.example. Use a private PostgreSQL 17 database. Generate independent random 32-byte values for the auth secret and first-user token. The latter is needed only through the first successful registration. Use the chosen HTTPS origin for BETTER_AUTH_URL. Leave STOREFRONT_ENABLED unset. Do not deploy the old website or enable its public API.

Route the entire HTTPS origin to the API, preserving /admin and /api. Overwrite forwarded headers at the single trusted proxy. Keep the internal port private and disable proxy caches for authenticated responses. Allow 260 MiB requests to accommodate multipart uploads. Readiness at /readyz checks PostgreSQL and the bucket. Liveness is at /healthz.

## Release and migration procedure

After an authorized push, require the complete CI workflow to pass on the exact final main commit. Update package versions and CHANGELOG in that candidate before running CI. After separate release authorization, tag that exact commit vX.Y.Z. The project-owned release workflow checks exact-commit main CI, rechecks dependencies, builds both images with matching metadata, smoke-tests migrations/configuration, scans images, then publishes version tags. Configure a required reviewer on GitHub's release environment. No latest tag or deployment webhook is used.

Build metadata RELEASE_VERSION, RELEASE_TAG, GIT_SHA and BUILD_TIME are CI build arguments embedded into both images. They are not Dokploy runtime inputs. CI and release commands stay available for deliberately authorized recovery; do not run full gates on a workstation without a specific full-local request.

Deploy the verified API version manually. Complete first-admin setup on the final HTTPS domain, add a spare passkey and invite the second owner. Passkeys registered for localhost do not work on the production domain. The committed catalogue migration inserts the six approved names as private drafts on a fresh database and preserves existing edits. The CRM uses these records to group work in the private library. Prices are entered on each order.

If startup reports migration_failed, stop the rollout. Use the locked Prisma CLI against that deployment database to inspect migration status, preserving error details privately. Do not run db push, reset, seed or migrate dev in production. Back up and use Prisma's documented resolve process only after identifying and repairing the actual migration failure. Rollback of an app image does not undo a schema migration.

After deploy, verify real sign-in, order editing, notes, upload/download, balance history, admin routing and System build identity. Retain the previous compatible image for manual rollback. No production Compose file or automatic deployment is provided.
