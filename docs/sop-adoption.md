# SOP adoption

Profile: combined public website/private application, advanced backend. Foundation: matching SOP templates adapted into a new monorepo. Better Auth grant/transaction patterns were adapted from the owner's existing personal finance application; no demo credentials or bypass were retained.

Authoritative source: https://github.com/codename-systems/codename-project-sops
Adopted revision: b26c3b14c98aa17a2b929d1f211e8d11cbb0440b
Retrieved: 2026-11-14T22:48:11.856Z (15 November 2026, 08:48 AEST).
Adoption date: 15 November 2026. This revision is fixed for this implementation and its follow-ups.

Copied baseline: docs/standards/*.md, docs/sops/*.md, docs/checklists/*.md and docs/ready-to-deploy.md from the matching report template. The Codename attribution SVG is copied into both apps. Relative links between standards, procedures and checklists retain their adopted layout. Upstream templates/examples not copied are reference-only links to the exact source revision.

Approved exceptions in the user's implementation plan:
- Personal ownership: VoytekMichalek/naptime-printing-co, instead of Codename organisation ownership.
- Matching GHCR namespace ghcr.io/voytekmichalek/naptime-printing-co-{api,site}.
- Project-owned CI and release workflows, preserving audits, browser coverage, exact-commit evidence and image smoke/security checks; private Codename reusable workflows cannot be called by this public personal repository. Untrusted/public work runs on GitHub-hosted runners.

The initial instantiation left R01–R19 unverified. See the [separate readiness assessment](ready-to-deploy.md) for current application evidence. Publication and deployment require their own authorisation.

## Private order CRM change

On 18 December 2026 the owner requested a private order CRM in place of the website. The active runtime now uses the Web Application track with one API image and the compiled web client. The historical storefront remains separate with its existing regression and image checks. The adopted revision and ownership exceptions above remain unchanged.

Current main retrieved through the installed read-only helper at 2026-12-18T00:36:31.792Z was b26c3b14c98aa17a2b929d1f211e8d11cbb0440b, identical to the adopted snapshot.

## Initial CRM release

The read-only helper retrieved main at 2026-12-18T01:50:00.554Z for v0.0.1. Its revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted snapshot and remains fixed for this release.

## Production deployment exception

On 18 December 2026 the owner explicitly requested automatic deployment to personal Dokploy after GitHub release publication. The helper confirmed the same adopted revision at 2026-12-18T02:51:08.100Z. This exception replaces the manual-only deployment policy for the private CRM release workflow. The public site is excluded. Main pushes and pull requests remain CI-only. The workflow may also redeploy the latest verified release by manual dispatch from main.

## Order and product updates

The read-only helper retrieved main at 2026-12-18T03:19:00.681Z for v0.0.2. Revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted baseline and remains fixed for this work.

## Order entry, printing and Kanban

The read-only helper retrieved main at 2026-12-18T03:56:31.137Z. Revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted baseline and remains fixed for this change.

## v0.1.0 release

The read-only helper retrieved main at 2026-12-18T05:25:44.879Z. Revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted baseline and remains fixed for this release.

## Completed orders and v0.2.0 release

The read-only helper retrieved main at 2026-12-19T20:14:06.193Z. Revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted baseline and remains fixed for this change.

## Kanban page scrolling and product previews

The read-only helper retrieved main at 2026-12-20T02:18:16.802Z. Revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted baseline and remains fixed for this change.

## Order navigation and home-screen installation

The read-only helper retrieved main at 2026-12-20T02:45:33.399Z. Revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted baseline and remains fixed for this change.

## Order form and v0.3.0 release

The read-only helper retrieved main at 2026-12-20T03:05:35.029Z. Revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted baseline and remains fixed for this release.

## Kanban due dates, postage expenses, mobile navigation and v0.4.0 release

The read-only helper retrieved main at 2026-12-20T03:58:04.736Z. Revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted baseline and remains fixed for this change.

## Order filters and Completed board

The read-only helper retrieved main at 2026-12-20T05:30:33.963Z. Revision b26c3b14c98aa17a2b929d1f211e8d11cbb0440b matches the adopted baseline and remains fixed for this change.

## Reports, payment follow-up and product galleries

The read-only helper retrieved main at 2026-12-24T01:27:04.403Z. Revision 6f14943094b4ac1835b1f04405e9d18b3f840661 is the fixed reference for this work. The adopted baseline b26c3b14c98aa17a2b929d1f211e8d11cbb0440b and approved exceptions remain in place.

## v0.5.0 release

The read-only helper retrieved main at 2026-12-24T02:46:20.572Z. Revision 6f14943094b4ac1835b1f04405e9d18b3f840661 is the fixed release reference. The adopted baseline and the approved CI, publication and CRM deployment exceptions remain unchanged.
