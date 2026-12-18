# CRM releases to Dokploy

The CRM needs one API image, PostgreSQL and a private object store. The original site image is unnecessary. Review readiness before launch and deploy only an authorised release.

## Cloudflare R2

Use the personal Cloudflare account. [Create a private bucket](https://developers.cloudflare.com/r2/buckets/create-buckets/) named naptime-printing-co-orders. Leave public access and custom domains disabled. Use [R2 credentials](https://developers.cloudflare.com/r2/api/tokens/) with Object Read & Write scoped to this bucket alone.

Set S3_BUCKET to the bucket name, S3_REGION to auto and S3_ENDPOINT to https://<account-id>.r2.cloudflarestorage.com. Store S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY only in the API runtime secret store. Do not give the application a bucket administrator token. Verify readiness, then test a disposable image through an authenticated order, including preview and original download. Keep database and object backups together and test a restore. If carrying existing uploads across, copy originals and previews with unchanged object keys before switching the database to the new store.

## Service

Use the Docker provider with `ghcr.io/voytekmichalek/naptime-printing-co-api:production` on internal port 4017. Set the runtime inputs in apps/api/.env.example. Use a private PostgreSQL 17 database. Generate independent random 32-byte values for the auth secret and first-user token. The latter is needed only through the first successful registration. Set BETTER_AUTH_URL to https://naptime.michalek.app. Leave STOREFRONT_ENABLED unset. Do not deploy the old website or enable its public API.

Route the entire HTTPS origin to the API, preserving /admin and /api. Overwrite forwarded headers at the single trusted proxy. Keep the internal port private and disable proxy caches for authenticated responses. Allow 260 MiB requests to accommodate multipart uploads. Readiness at /readyz checks PostgreSQL and the bucket. Liveness is at /healthz.

## Release and migration procedure

After an authorised push, require the complete CI workflow to pass on the exact final main commit. Update package versions and CHANGELOG in that candidate before running CI. After separate release authorisation, tag that exact commit vX.Y.Z. The release workflow checks exact-commit main CI, rechecks dependencies, builds both images with matching metadata, smoke-tests migrations and configuration, scans images, then publishes the versioned images and GitHub release.

Enable Autodeploy for the CRM application in Dokploy. Store its Deployments tab webhook URL in GitHub Actions as `DOKPLOY_DEPLOY_WEBHOOK`. Keep the URL private. Never attach it to repository push events. No Dokploy account API key, database credentials or R2 keys are needed in GitHub.

The deployment job serialises production updates. It checks the latest stable release, passing CI and embedded image metadata before promoting the versioned API image to `production`. Then it calls the webhook and waits for three consecutive ready responses with the expected release tag and full commit. The original v0.0.1 image predates those headers, so that specific commit uses a comparison with the release image's HTML and hashed asset references. Check the deployment history in Dokploy when redeploying an unchanged version.

If a deployment fails after publication, check the application's deployment history, container logs and readiness. Fix the cause, then select **Actions → Release → Run workflow** on main. This redeploys the latest published stable CRM image without creating a tag, rebuilding or publishing another release. To roll back, pin the previous compatible version in Dokploy and deploy it manually. Restore the production tag after recovery.

Build metadata RELEASE_VERSION, RELEASE_TAG, GIT_SHA and BUILD_TIME are CI build arguments embedded into both images. They are not Dokploy runtime inputs. CI and release commands stay available for deliberately authorized recovery; do not run full gates on a workstation without a specific full-local request.

Complete first-admin setup on the final HTTPS domain, add a spare passkey and invite the second owner. Passkeys registered for localhost do not work on the production domain. The committed catalogue migration inserts the six approved names as private drafts on a fresh database and preserves existing edits. The CRM uses these records to group work in the private library. Prices are entered on each order.

If startup reports migration_failed, stop the rollout. Use the locked Prisma CLI against that deployment database to inspect migration status, preserving error details privately. Do not run db push, reset, seed or migrate dev in production. Back up and use Prisma's documented resolve process only after identifying and repairing the actual migration failure. Rollback of an app image does not undo a schema migration.

After deployment, verify real sign-in, order editing, notes, upload and download, balance history, admin routing and System build identity. Retain the previous compatible image for manual rollback.
